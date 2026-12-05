/** The site styles, in picker order. */
export const STYLE_IDS = ["fete", "swiss", "neon", "retro", "alpine", "kiosk", "chalet", "rave", "post", "riso"] as const;
export type StyleId = (typeof STYLE_IDS)[number];

export const SCHEMES = ["system", "light", "dark"] as const;
export type Scheme = (typeof SCHEMES)[number];

/** How a device looks: the host's look travels to the big screen of their party. */
export interface Look {
	style: StyleId;
	scheme: Scheme;
}
