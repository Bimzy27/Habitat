/** The most a widget may ask of the phone, for both fights together: pictures, pixels in the backdrop and all pictures, and the size of the file.
    `npm run smoke -- --walk android` measures it. When a limit breaks, make the drawing cheaper rather than raise it. */
export const BUDGET = { cuts: 16, pixels: 2_000_000, bytes: 460_000 }
