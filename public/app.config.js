export default {
  name: "Narriva",
  tagline: "Beyond reading. Into the story. Every book has a voice — open one and it begins.",
  icon: "book",
  look: "paper",
  currency: "USD",
  storageKey: "narriva-1",

  types: {
    book: {
      label: "Book",
      plural: "Books",
      fields: {
        title: { type: "text", label: "Title", required: true },
        author: { type: "text", label: "Author" },
        genre: { type: "select", label: "Genre", options: ["Fantasy", "Mystery", "Romance", "Adventure"], tones: ["violet", "blue", "red", "green"] },
        note: { type: "text", label: "Note" },
      },
      sample: [
        { title: "The Lantern Keeper's Daughter", author: "Amara Osei", genre: "Fantasy", note: "A coastal town, a light that never dies, a secret kept in salt water." },
        { title: "The Midnight Archive", author: "Julian Vale", genre: "Mystery", note: "A library that only opens at midnight. One book is missing every night." },
        { title: "Letters to a Summer Storm", author: "Priya Nair", genre: "Romance", note: "Two strangers. One borrowed house. A summer that changes everything." },
        { title: "The Cartographer's Secret", author: "Tomás Rivera", genre: "Adventure", note: "A map with one island too many — and a voyage to find it." },
      ],
    },
  },

  screens: [
    { name: "Discover", icon: "book", blocks: [{ block: "shelf" }] },
    { name: "Read", icon: "leaf", blocks: [{ block: "reader" }] },
    { name: "Universe", icon: "star", blocks: [{ block: "universe" }] },
  ],
};
