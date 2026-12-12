/** A file a bundler gives as its address (Vite's `?url`): codeFontFiles.ts takes the code fonts so. */
declare module '*.ttf?url' {
  const url: string;
  export default url;
}
