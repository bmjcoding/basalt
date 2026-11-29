declare module "*.png" {
  const url: string;
  export default url;
}

declare module "*.jpg" {
  const url: string;
  export default url;
}

// A block's own stylesheet (blocks/NAME/NAME.css), read as text and drawn in a <style> by the round that shows it.
declare module "*.css" {
  const text: string;
  export default text;
}
