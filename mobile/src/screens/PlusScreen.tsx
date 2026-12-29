import React, { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Check, ChevronLeft, CreditCard, Crown, Globe, Info, Lock, Palette, ShieldCheck, Sparkles, X } from 'lucide-react-native';
import { FREE_ONLINE_BOOKS } from '../data/online';
import { TRIAL_DAYS, useApp } from '../state/AppState';
import {
  EMAIL_RE,
  PlanKey,
  VerifiedPayment,
  clearPendingCheckout,
  loadPendingCheckout,
  openPaystackCheckout,
  paymentsMode,
  paystackConfigured,
  savePendingCheckout,
  startPaystackCheckout,
  takeWebReturnReference,
  verifyPaystackPayment,
} from '../utils/paystack';
import { colors, fonts } from '../theme';
import { Glass, GradientButton, IconButton, PressableScale, Reveal } from '../components/ui';
import { select, success } from '../utils/feedback';

/* ====================================================================== */
/*  Narriva Plus                                                            */
/*  · Paystack configured (EXPO_PUBLIC_PAYSTACK_FUNCTIONS_URL set):        */
/*    Subscribe opens Paystack's hosted checkout and verifies through the  */
/*    worker. The app never sees the Paystack secret key or card details.  */
/*  · Not configured, development build: clearly-labelled demo mode —      */
/*    plans switch on locally on this device and nothing is charged.       */
/*  · Not configured, release build: payments are unavailable and Plus     */
/*    cannot be switched on (fails closed).                                */
/* ====================================================================== */

const PLANS: { key: PlanKey; label: string; price: string; per: string; note?: string }[] = [
  { key: 'monthly', label: 'Monthly', price: '$4.99', per: 'per month' },
  { key: 'yearly', label: 'Yearly', price: '$39.99', per: 'per year', note: 'Save 33%' },
];

const FEATURES: { icon: typeof Globe; tint: string; title: string; free: string; plus: string }[] = [
  { icon: Globe, tint: '#7CECD0', title: 'Online library', free: `${FREE_ONLINE_BOOKS} classics`, plus: 'Unlimited classics' },
  { icon: Palette, tint: '#FF8FB1', title: 'Ebook & character wallpapers', free: '2 per style', plus: 'Every style & book' },
  { icon: Sparkles, tint: '#FFC97A', title: 'Narrator, atmosphere & StoryFlow', free: 'Included', plus: 'Included' },
];

type ShellState = 'idle' | 'starting' | 'awaiting' | 'verifying';

export default function PlusScreen({ onClose, onOpenOnline }: { onClose: () => void; onOpenOnline: () => void }) {
  const insets = useSafeAreaInsets();
  const { plus, plusLabel, isPlus, trialDaysLeft, startTrial, subscribe, cancelPlus, openOnlineCount, freeOnlineLeft } = useApp();
  const [plan, setPlan] = useState<PlanKey>('yearly');
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [shell, setShell] = useState<ShellState>('idle');
  const [checkoutUrl, setCheckoutUrl] = useState<string | null>(null);
  const [pendingRef, setPendingRef] = useState<string | null>(null);

  const isTrial = trialDaysLeft > 0;
  const isPaid = plus.status === 'plus' && isPlus;
  const paidWithPaystack = isPaid && plus.provider === 'paystack';

  const finishSuccess = useCallback(
    async (paid: VerifiedPayment, reference: string) => {
      const p = paid.plan;
      select();
      success();
      subscribe(p, { provider: 'paystack', reference, token: paid.token, expiresAt: paid.expiresAt });
      await clearPendingCheckout();
      setPendingRef(reference);
      setCheckoutUrl(null);
      setShell('idle');
      setError(null);
      setNotice(`Payment confirmed by Paystack (ref ${reference}). Plus · ${p === 'yearly' ? 'Yearly' : 'Monthly'} is now active.`);
    },
    [subscribe],
  );

  const verifyNow = useCallback(
    async (reference: string) => {
      setShell('verifying');
      setError(null);
      const r = await verifyPaystackPayment(reference);
      if (r.ok) {
        await finishSuccess(r, reference);
      } else {
        setShell('idle');
        setError(r.pending ? 'Paystack says the payment is still processing. Finish it in the browser, then tap Verify again in a moment.' : r.error);
      }
    },
    [finishSuccess],
  );

  // Coming back from Paystack: on web the checkout redirects here with ?reference=…;
  // on a phone the pending reference is stored on the device. Verify it automatically once.
  useEffect(() => {
    let alive = true;
    (async () => {
      const webRef = takeWebReturnReference();
      const pending = await loadPendingCheckout();
      if (!paystackConfigured) return;
      const fresh = pending && Date.now() - pending.startedAt < 30 * 60000 ? pending : null;
      const reference = webRef || fresh?.reference;
      if (!reference) return;
      if (fresh?.plan) setPlan(fresh.plan);
      setPendingRef(reference);
      setShell('verifying');
      const r = await verifyPaystackPayment(reference);
      if (!alive) return;
      if (r.ok) await finishSuccess(r, reference);
      else {
        setShell('idle');
        if (webRef) setError(r.error);
        else setNotice(null);
      }
    })();
    return () => {
      alive = false;
    };
  }, [finishSuccess]);

  const doTrial = () => {
    select();
    startTrial();
    success();
    setNotice(`Trial switched on locally for ${TRIAL_DAYS} days. No card was asked for and nothing will be charged. You can end it any time before it finishes.`);
  };

  /* ---------- Paystack checkout ---------- */
  const doPaystackCheckout = async () => {
    select();
    setError(null);
    setNotice(null);
    const mail = email.trim();
    if (!EMAIL_RE.test(mail)) {
      setError('Enter a valid email address so Paystack can send your receipt.');
      return;
    }
    setShell('starting');
    const r = await startPaystackCheckout(plan, mail);
    if (!r.ok) {
      setShell('idle');
      setError(r.error);
      return;
    }
    await savePendingCheckout({ reference: r.reference, plan, startedAt: Date.now() });
    setPendingRef(r.reference);
    setCheckoutUrl(r.authorizationUrl);
    const opened = await openPaystackCheckout(r.authorizationUrl);
    setShell('awaiting');
    if (!opened) setError('Could not open the browser. Tap “Reopen Paystack checkout” below.');
  };

  /* ---------- demo subscribe (no Paystack configured) ---------- */
  const doDemoSubscribe = () => {
    select();
    subscribe(plan, { provider: 'demo' });
    success();
    setNotice(`Plus (${plan === 'yearly' ? 'Yearly' : 'Monthly'}) switched on locally. This is a demo — no payment was taken.`);
  };

  const doCancel = () => {
    select();
    cancelPlus();
    if (isTrial && !isPaid) {
      setNotice('Trial ended early — you are back on Free. Nothing was charged and no card was ever on file.');
    } else if (paidWithPaystack) {
      setNotice('Plan cancelled on this device and switched back to Free. Nothing further will be charged: this build takes a single payment per period and does not set up automatic renewal.');
    } else {
      setNotice('Plan cancelled and switched back to Free. Nothing was charged, so there is nothing to refund.');
    }
    setShell('idle');
    setCheckoutUrl(null);
  };

  const busy = shell === 'starting' || shell === 'verifying';
  const cancelLabel = isTrial && !isPaid ? 'End trial now and stay on Free' : 'Cancel plan and return to Free';

  return (
    <View style={styles.root}>
      <LinearGradient colors={['#24122E', '#0E0819', '#04030A']} style={StyleSheet.absoluteFill} />
      <View style={styles.topGlow} pointerEvents="none" />

      <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
        <IconButton icon={<ChevronLeft size={20} color={colors.ink} strokeWidth={2.4} />} onPress={onClose} size={40} accessibilityLabel="Close Narriva Plus" />
        <View style={{ flex: 1, paddingHorizontal: 10 }}>
          <Text style={styles.title}>Narriva Plus</Text>
          <Text style={styles.subtitle}>{plusLabel}</Text>
        </View>
        <View style={[styles.statusPill, isPlus && { borderColor: 'rgba(255,201,122,0.6)', backgroundColor: 'rgba(255,201,122,0.14)' }]}>
          <Crown size={12} color={isPlus ? colors.gold : colors.soft} strokeWidth={2.2} />
          <Text style={[styles.statusPillText, isPlus && { color: '#FFE3B8' }]}>{isPlus ? 'Active' : 'Free'}</Text>
        </View>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.body, { paddingBottom: 36 + insets.bottom }]}>
        {/* Hero */}
        <Reveal>
          <LinearGradient colors={['rgba(255,201,122,0.22)', 'rgba(255,111,165,0.10)', 'rgba(111,91,255,0.10)']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
            <View style={styles.heroIcon}>
              <Crown size={26} color="#24122B" strokeWidth={2.2} />
            </View>
            <Text style={styles.heroTitle}>Read without limits</Text>
            <Text style={styles.heroText}>
              The whole Project Gutenberg shelf, every wallpaper style, and everything already included in the free plan — with no ceiling on how many classics you open.
            </Text>
          </LinearGradient>
        </Reveal>

        {/* Connection notice — always visible, never buried */}
        {paystackConfigured ? (
          <View style={[styles.demoBox, styles.payNotice]}>
            <ShieldCheck size={15} color={colors.mint} strokeWidth={2.3} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.demoTitle, { color: colors.mint }]}>Paystack checkout connected</Text>
              <Text style={styles.demoText}>
                Subscribing opens Paystack&apos;s secure hosted checkout in your browser. Narriva never sees or stores your card details — the payment is confirmed by our payment worker before Plus switches on.
              </Text>
            </View>
          </View>
        ) : paymentsMode === 'off' ? (
          <View style={styles.demoBox}>
            <Info size={15} color={colors.gold} strokeWidth={2.3} />
            <View style={{ flex: 1 }}>
              <Text style={styles.demoTitle}>Narriva Plus is not available yet</Text>
              <Text style={styles.demoText}>Payments are not switched on in this version of the app. Everything in the free plan keeps working as usual.</Text>
            </View>
          </View>
        ) : (
          <View style={styles.demoBox}>
            <Info size={15} color={colors.gold} strokeWidth={2.3} />
            <View style={{ flex: 1 }}>
              <Text style={styles.demoTitle}>Demo build — Paystack is not connected yet</Text>
              <Text style={styles.demoText}>
                Nothing on this screen charges money or collects card details. The trial and plans are switched on and off locally on this device, so you can try how Plus would feel. Add your payment worker URL (see mobile/.env.example) to turn on real Paystack checkout.
              </Text>
            </View>
          </View>
        )}

        {/* Compare */}
        <Text style={styles.label}>WHAT CHANGES WITH PLUS</Text>
        <Glass radius={22} style={styles.compare}>
          <View style={styles.compareHead}>
            <Text style={[styles.colHead, { flex: 1.35 }]}>FEATURE</Text>
            <Text style={[styles.colHead, { flex: 0.85, textAlign: 'center' }]}>FREE</Text>
            <Text style={[styles.colHead, { flex: 1.55, textAlign: 'center', color: colors.gold }]}>PLUS</Text>
          </View>
          {FEATURES.map((f, i) => {
            const Icon = f.icon;
            return (
              <View key={f.title} style={[styles.compareRow, i === FEATURES.length - 1 && { borderBottomWidth: 0 }]}>
                <View style={{ flex: 1.35, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <View style={[styles.featIcon, { backgroundColor: `${f.tint}22`, borderColor: `${f.tint}55` }]}>
                    <Icon size={13} color={f.tint} strokeWidth={2.2} />
                  </View>
                  <Text style={styles.featTitle}>{f.title}</Text>
                </View>
                <Text style={[styles.cell, { flex: 0.85 }]}>{f.free}</Text>
                <View style={{ flex: 1.55, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, paddingLeft: 2 }}>
                  <Check size={12} color={colors.mint} strokeWidth={2.8} />
                  <Text style={[styles.cell, { color: colors.ink, flex: 1, textAlign: 'left' }]}>{f.plus}</Text>
                </View>
              </View>
            );
          })}
        </Glass>

        {/* Where you are right now */}
        <View style={styles.nowBox}>
          <Text style={styles.nowTitle}>YOUR PLAN RIGHT NOW</Text>
          <Text style={styles.nowText}>
            {isPaid
              ? `Plus · ${plus.plan === 'yearly' ? 'Yearly' : 'Monthly'} plan (${plus.provider === 'paystack' ? 'paid via Paystack' : 'demo, local'}${plus.since ? `, active since ${new Date(plus.since).toLocaleDateString()}` : ''}).`
              : isTrial
                ? `Trial · ${trialDaysLeft} ${trialDaysLeft === 1 ? 'day' : 'days'} left of ${TRIAL_DAYS}. No payment method is on file, so nothing can be charged — and you can end the trial yourself at any time before it finishes.`
                : `Free plan · ${openOnlineCount} online ${openOnlineCount === 1 ? 'book' : 'books'} opened, ${freeOnlineLeft} of ${FREE_ONLINE_BOOKS} still open to you.`}
          </Text>
          {isPaid && plus.reference ? <Text style={styles.receipt}>Receipt · Paystack ref {plus.reference}</Text> : null}
        </View>

        {notice ? (
          <View style={styles.notice}>
            <Check size={14} color={colors.mint} strokeWidth={2.8} />
            <Text style={styles.noticeText}>{notice}</Text>
          </View>
        ) : null}
        {error ? (
          <View style={styles.errorBox}>
            <Info size={14} color={colors.rose} strokeWidth={2.6} />
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}

        {/* Actions */}
        {!isPlus ? (
          paystackConfigured ? (
            <>
              <Text style={[styles.label, { marginTop: 22 }]}>PICK A PLAN</Text>
              <View style={{ flexDirection: 'row', gap: 10 }}>
                {PLANS.map((p) => {
                  const on = plan === p.key;
                  return (
                    <PressableScale key={p.key} onPress={() => { select(); setPlan(p.key); setError(null); }} scaleTo={0.97} containerStyle={{ flex: 1 }} accessibilityLabel={`${p.label} plan, ${p.price} ${p.per}`}>
                      <View style={[styles.planCard, on && styles.planCardOn]}>
                        {p.note ? (
                          <View style={styles.planBadge}>
                            <Text style={styles.planBadgeText}>{p.note}</Text>
                          </View>
                        ) : null}
                        <Text style={styles.planLabel}>{p.label}</Text>
                        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 4 }}>
                          <Text style={styles.planPrice}>{p.price}</Text>
                          <Text style={styles.planPer}>{p.per}</Text>
                        </View>
                        <View style={[styles.radio, on && { borderColor: colors.gold, backgroundColor: 'rgba(255,201,122,0.2)' }]}>
                          {on ? <Check size={12} color={colors.gold} strokeWidth={3} /> : null}
                        </View>
                      </View>
                    </PressableScale>
                  );
                })}
              </View>
              <Text style={styles.priceNote}>One payment for the period you choose, taken on Paystack&apos;s secure checkout page. Automatic renewal is not set up.</Text>

              <Text style={[styles.inputLabel]}>EMAIL FOR YOUR RECEIPT</Text>
              <TextInput
                value={email}
                onChangeText={setEmail}
                placeholder="you@example.com"
                placeholderTextColor={colors.faint}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="email-address"
                accessibilityLabel="Email for receipt"
                style={styles.emailInput}
              />

              {shell === 'awaiting' && pendingRef ? (
                <View style={styles.payBox}>
                  <Text style={styles.payBoxTitle}>FINISH THE PAYMENT ON PAYSTACK</Text>
                  <Text style={styles.payBoxText}>
                    Complete the payment in the browser window that just opened, then come back and tap Verify payment. Reference: {pendingRef}
                  </Text>
                  <View style={{ marginTop: 12 }}>
                    <GradientButton label="Verify payment" icon={<Check size={15} color="#24122B" strokeWidth={2.6} />} onPress={() => verifyNow(pendingRef)} />
                  </View>
                  <View style={{ flexDirection: 'row', gap: 8, marginTop: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
                    {checkoutUrl ? (
                      <PressableScale onPress={() => openPaystackCheckout(checkoutUrl)} style={{ borderRadius: 999 }} accessibilityLabel="Reopen Paystack checkout">
                        <View style={styles.ghostPill}>
                          <CreditCard size={13} color={colors.ink} strokeWidth={2.3} />
                          <Text style={styles.ghostPillText}>Reopen checkout</Text>
                        </View>
                      </PressableScale>
                    ) : null}
                    <PressableScale
                      onPress={() => { setShell('idle'); setPendingRef(null); setCheckoutUrl(null); clearPendingCheckout(); }}
                      style={{ borderRadius: 999 }}
                      accessibilityLabel="Cancel checkout"
                    >
                      <View style={styles.ghostPill}>
                        <X size={13} color={colors.soft} strokeWidth={2.4} />
                        <Text style={[styles.ghostPillText, { color: colors.soft }]}>Cancel checkout</Text>
                      </View>
                    </PressableScale>
                  </View>
                </View>
              ) : (
                <View style={{ marginTop: 14 }}>
                  <GradientButton
                    label={shell === 'starting' ? 'Opening Paystack…' : shell === 'verifying' ? 'Checking payment…' : `Subscribe · ${plan === 'yearly' ? 'Yearly $39.99' : 'Monthly $4.99'}`}
                    icon={<Lock size={15} color="#24122B" strokeWidth={2.5} />}
                    onPress={doPaystackCheckout}
                    disabled={busy}
                  />
                  <Text style={styles.smallNote}>You&apos;ll finish on Paystack&apos;s hosted checkout page. Plus switches on here only after Paystack confirms the payment.</Text>
                </View>
              )}
            </>
          ) : paymentsMode === 'off' ? null : (
            <>
              {plus.status === 'free' && !plus.trialUsed ? (
                <View style={{ marginTop: 16 }}>
                  <GradientButton label={`Start ${TRIAL_DAYS}-day free trial`} icon={<Sparkles size={16} color="#24122B" strokeWidth={2.5} />} glowColor="#FFC97A" onPress={doTrial} />
                  <Text style={styles.smallNote}>Simulated trial: it simply switches Plus on for {TRIAL_DAYS} days on this device. No card, no charge — and you can end it early from this screen.</Text>
                </View>
              ) : null}

              <Text style={[styles.label, { marginTop: 22 }]}>OR PICK A PLAN (DEMO)</Text>
              <View style={{ flexDirection: 'row', gap: 10 }}>
                {PLANS.map((p) => {
                  const on = plan === p.key;
                  return (
                    <PressableScale key={p.key} onPress={() => { select(); setPlan(p.key); }} scaleTo={0.97} containerStyle={{ flex: 1 }} accessibilityLabel={`${p.label} plan, ${p.price} ${p.per}`}>
                      <View style={[styles.planCard, on && styles.planCardOn]}>
                        {p.note ? (
                          <View style={styles.planBadge}>
                            <Text style={styles.planBadgeText}>{p.note}</Text>
                          </View>
                        ) : null}
                        <Text style={styles.planLabel}>{p.label}</Text>
                        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 4 }}>
                          <Text style={styles.planPrice}>{p.price}</Text>
                          <Text style={styles.planPer}>{p.per}</Text>
                        </View>
                        <View style={[styles.radio, on && { borderColor: colors.gold, backgroundColor: 'rgba(255,201,122,0.2)' }]}>
                          {on ? <Check size={12} color={colors.gold} strokeWidth={3} /> : null}
                        </View>
                      </View>
                    </PressableScale>
                  );
                })}
              </View>
              <Text style={styles.priceNote}>Placeholder prices for the demo — they are not charged, stored or sent anywhere.</Text>
              <View style={{ marginTop: 12 }}>
                <GradientButton label={`Subscribe · ${plan === 'yearly' ? 'Yearly $39.99' : 'Monthly $4.99'} (demo)`} icon={<Crown size={15} color="#24122B" strokeWidth={2.5} />} onPress={doDemoSubscribe} />
              </View>
            </>
          )
        ) : (
          <View style={{ marginTop: 18, gap: 10 }}>
            <GradientButton label="Browse the online library" icon={<Globe size={15} color="#24122B" strokeWidth={2.5} />} onPress={() => { onClose(); onOpenOnline(); }} />
            <PressableScale onPress={doCancel} style={{ borderRadius: 999 }} accessibilityLabel="Cancel Plus plan">
              <View style={styles.cancelBtn}>
                <X size={14} color={colors.rose} strokeWidth={2.4} />
                <Text style={styles.cancelBtnText}>{cancelLabel}</Text>
              </View>
            </PressableScale>
            <Text style={styles.smallNote}>
              {paidWithPaystack
                ? 'Cancel any time. This build takes a single payment per period (no automatic renewal), so cancelling charges nothing more; it switches this device back to Free straight away.'
                : isTrial && !isPaid
                  ? 'You are on the free trial: no payment method is on file, so ending it now costs nothing and charges nothing later.'
                  : 'Demo build: cancelling is instant and local, like switching it on.'}
            </Text>
          </View>
        )}

        <Text style={styles.foot}>
          {paystackConfigured
            ? 'Payments are processed by Paystack. Your plan is confirmed by our payment worker and re-checked when the app starts; it is tied to this install, and accounts and cross-device sync are not part of this build.'
            : paymentsMode === 'off'
              ? 'Narriva Plus will open here once payments are available.'
              : 'Narriva Plus in this build is a preview of the plan design. Production billing, receipts and account sync are not part of this demo.'}
        </Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, overflow: 'hidden' },
  topGlow: { position: 'absolute', top: -130, right: -90, width: 320, height: 320, borderRadius: 220, backgroundColor: '#FFB35C', opacity: 0.16 },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingBottom: 10 },
  title: { fontFamily: fonts.display, fontSize: 24, color: '#FFF9F0' },
  subtitle: { fontFamily: fonts.uiSemi, fontSize: 11.5, color: colors.muted, marginTop: 1 },
  statusPill: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingVertical: 7, paddingHorizontal: 11, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.07)', borderWidth: 1, borderColor: colors.line },
  statusPillText: { fontFamily: fonts.uiBold, fontSize: 11.5, color: colors.soft },

  body: { paddingHorizontal: 18, paddingTop: 8 },
  hero: { alignItems: 'center', paddingVertical: 22, paddingHorizontal: 20, borderRadius: 26, borderWidth: 1, borderColor: 'rgba(255,201,122,0.32)' },
  heroIcon: { width: 58, height: 58, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFD58F', marginBottom: 12 },
  heroTitle: { fontFamily: fonts.display, fontSize: 27, color: '#FFF9F0', textAlign: 'center' },
  heroText: { fontFamily: fonts.uiMedium, fontSize: 13, lineHeight: 19.5, color: colors.soft, textAlign: 'center', marginTop: 7 },

  demoBox: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginTop: 14, padding: 13, borderRadius: 18, backgroundColor: 'rgba(255,201,122,0.1)', borderWidth: 1, borderColor: 'rgba(255,201,122,0.4)' },
  payNotice: { backgroundColor: 'rgba(124,236,208,0.08)', borderColor: 'rgba(124,236,208,0.34)' },
  demoTitle: { fontFamily: fonts.uiBold, fontSize: 13, color: '#FFE3B8' },
  demoText: { fontFamily: fonts.uiMedium, fontSize: 12, lineHeight: 17.5, color: colors.soft, marginTop: 3 },

  label: { fontFamily: fonts.uiBold, fontSize: 9.5, letterSpacing: 1.6, color: colors.gold, marginTop: 22, marginBottom: 9, marginLeft: 2 },
  compare: { paddingHorizontal: 14, paddingVertical: 4, borderRadius: 22 },
  compareHead: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.1)' },
  colHead: { fontFamily: fonts.uiBold, fontSize: 8.5, letterSpacing: 1.3, color: colors.faint },
  compareRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.07)' },
  featIcon: { width: 28, height: 28, borderRadius: 10, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  featTitle: { flex: 1, fontFamily: fonts.uiBold, fontSize: 12, lineHeight: 16, color: colors.ink },
  cell: { fontFamily: fonts.uiMedium, fontSize: 11, lineHeight: 15, color: colors.soft, textAlign: 'center' },

  nowBox: { marginTop: 16, padding: 13, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.045)', borderWidth: 1, borderColor: colors.line },
  nowTitle: { fontFamily: fonts.uiBold, fontSize: 9, letterSpacing: 1.4, color: colors.muted, marginBottom: 4 },
  nowText: { fontFamily: fonts.uiMedium, fontSize: 12.5, lineHeight: 18, color: colors.soft },
  receipt: { fontFamily: fonts.uiSemi, fontSize: 10.5, lineHeight: 15, color: colors.faint, marginTop: 6 },

  notice: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginTop: 12, padding: 11, borderRadius: 16, backgroundColor: 'rgba(124,236,208,0.09)', borderWidth: 1, borderColor: 'rgba(124,236,208,0.3)' },
  noticeText: { flex: 1, fontFamily: fonts.uiSemi, fontSize: 12, lineHeight: 17, color: colors.mint },
  errorBox: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginTop: 12, padding: 11, borderRadius: 16, backgroundColor: 'rgba(255,143,177,0.09)', borderWidth: 1, borderColor: 'rgba(255,143,177,0.35)' },
  errorText: { flex: 1, fontFamily: fonts.uiSemi, fontSize: 12, lineHeight: 17, color: '#FFC7D6' },

  smallNote: { fontFamily: fonts.uiMedium, fontSize: 11, lineHeight: 16, color: colors.muted, textAlign: 'center', marginTop: 9, paddingHorizontal: 6 },

  inputLabel: { fontFamily: fonts.uiBold, fontSize: 9.5, letterSpacing: 1.6, color: colors.gold, marginTop: 16, marginBottom: 7, marginLeft: 2 },
  emailInput: { height: 48, borderRadius: 16, paddingHorizontal: 15, backgroundColor: 'rgba(255,255,255,0.06)', borderWidth: 1, borderColor: colors.lineStrong, color: colors.ink, fontFamily: fonts.uiSemi, fontSize: 14 },

  payBox: { marginTop: 14, padding: 14, borderRadius: 20, backgroundColor: 'rgba(111,91,255,0.12)', borderWidth: 1, borderColor: 'rgba(154,140,255,0.45)' },
  payBoxTitle: { fontFamily: fonts.uiBold, fontSize: 9.5, letterSpacing: 1.5, color: colors.lilac, marginBottom: 5 },
  payBoxText: { fontFamily: fonts.uiMedium, fontSize: 12.5, lineHeight: 18, color: colors.soft },
  ghostPill: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 9, paddingHorizontal: 14, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.07)', borderWidth: 1, borderColor: colors.line },
  ghostPillText: { fontFamily: fonts.uiBold, fontSize: 12, color: colors.ink },

  planCard: { padding: 14, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.05)', borderWidth: 1.5, borderColor: colors.line, minHeight: 112, overflow: 'hidden' },
  planCardOn: { borderColor: 'rgba(255,201,122,0.8)', backgroundColor: 'rgba(255,201,122,0.1)' },
  planBadge: { position: 'absolute', right: 10, top: 10, paddingVertical: 3, paddingHorizontal: 8, borderRadius: 999, backgroundColor: 'rgba(124,236,208,0.18)' },
  planBadgeText: { fontFamily: fonts.uiBold, fontSize: 9.5, color: colors.mint },
  planLabel: { fontFamily: fonts.uiBold, fontSize: 11, letterSpacing: 1.2, color: colors.soft, marginBottom: 5 },
  planPrice: { fontFamily: fonts.display, fontSize: 25, color: '#FFF9F0' },
  planPer: { fontFamily: fonts.uiMedium, fontSize: 10.5, color: colors.muted },
  radio: { position: 'absolute', left: 14, bottom: 12, width: 20, height: 20, borderRadius: 10, borderWidth: 1.5, borderColor: colors.lineStrong, alignItems: 'center', justifyContent: 'center' },
  priceNote: { fontFamily: fonts.uiMedium, fontSize: 10.5, lineHeight: 15, color: colors.faint, marginTop: 8, textAlign: 'center' },

  cancelBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, paddingVertical: 12, borderRadius: 999, backgroundColor: 'rgba(255,143,177,0.08)', borderWidth: 1, borderColor: 'rgba(255,143,177,0.32)' },
  cancelBtnText: { fontFamily: fonts.uiBold, fontSize: 13, color: colors.rose },

  foot: { fontFamily: fonts.uiMedium, fontSize: 10.5, lineHeight: 15.5, color: colors.faint, textAlign: 'center', marginTop: 20, paddingHorizontal: 6 },
});
