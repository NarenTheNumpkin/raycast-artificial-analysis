const PROVIDERS: Record<string, string> = {
  ai21labs: "ai21",
  ai21: "ai21",
  lg: "lg",
  lgairesearch: "lg",
  nousresearch: "nousresearch",
  inception: "inception",
  inceptionlabs: "inception",
  tencenthunyuan: "hunyuan",
  bytedanceseed: "bytedance",
  openai: "openai",
  anthropic: "anthropic",
  google: "gemini",
  googledeepmind: "gemini",
  meta: "meta",
  metaai: "meta",
  xai: "xai",
  spacexai: "xai",
  deepseek: "deepseek",
  deepseekai: "deepseek",
  alibaba: "qwen",
  alibabacloud: "qwen",
  qwen: "qwen",
  kimi: "kimi",
  moonshotai: "kimi",
  moonshot: "kimi",
  mistral: "mistral",
  mistralai: "mistral",
  minimax: "minimax",
  nvidia: "nvidia",
  zai: "zai",
  zhipuai: "zai",
  zhipu: "zai",
  stepfun: "stepfun",
  step: "stepfun",
  cohere: "cohere",
  microsoft: "microsoft",
  microsoftazure: "microsoft",
  ibm: "ibm",
  amazon: "aws",
  aws: "aws",
  amazonwebservices: "aws",
  baidu: "baidu",
  bytedance: "bytedance",
  perplexity: "perplexity",
  perplexityai: "perplexity",
  tencent: "tencent",
};

export interface BrandColor {
  light: string;
  dark: string;
}

/**
 * Each logo's own brand color, as one solid fill. Multicolor and gradient marks (Gemini, MiniMax, Microsoft) use
 * their dominant color; marks that are black or white by design (OpenAI, xAI, Kimi, …) are left out and follow the
 * text color. Dark-mode variants are lightened where the brand color would be unreadable on a dark card.
 */
const BRAND_COLORS: Record<string, BrandColor> = {
  anthropic: { light: "#D97757", dark: "#D97757" },
  gemini: { light: "#3186FF", dark: "#4C97FF" },
  meta: { light: "#0081FB", dark: "#2E95FF" },
  deepseek: { light: "#4D6BFE", dark: "#6B85FF" },
  qwen: { light: "#615CED", dark: "#8480F5" },
  mistral: { light: "#FA520F", dark: "#FF6A2B" },
  minimax: { light: "#E73562", dark: "#F25A80" },
  nvidia: { light: "#76B900", dark: "#76B900" },
  microsoft: { light: "#00A4EF", dark: "#2CB5F5" },
  cohere: { light: "#FF7759", dark: "#FF7759" },
  perplexity: { light: "#20808D", dark: "#20B8CD" },
  aws: { light: "#FF9900", dark: "#FF9900" },
  ibm: { light: "#0F62FE", dark: "#4589FF" },
  baidu: { light: "#2932E1", dark: "#5B63F0" },
  bytedance: { light: "#325AB4", dark: "#4F86F7" },
  hunyuan: { light: "#0052D9", dark: "#3D8BFF" },
  tencent: { light: "#0052D9", dark: "#3D8BFF" },
  ai21: { light: "#EC006C", dark: "#FF3D8F" },
  lg: { light: "#A50034", dark: "#E6336B" },
};

function providerKey(creator: string): string | undefined {
  return PROVIDERS[creator.toLocaleLowerCase("en").replace(/[^a-z0-9]/g, "")];
}

export function providerAsset(creator: string): string | undefined {
  const icon = providerKey(creator);
  return icon ? `providers/${icon}.svg` : undefined;
}

/** The provider logo's brand color, or undefined when the logo is monochrome by design. */
export function providerBrandColor(creator: string): BrandColor | undefined {
  const icon = providerKey(creator);
  return icon ? BRAND_COLORS[icon] : undefined;
}

export function providerInitials(creator: string): string {
  return (
    creator
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((word) => [...word][0] ?? "")
      .join("")
      .toLocaleUpperCase("en") || "AI"
  );
}
