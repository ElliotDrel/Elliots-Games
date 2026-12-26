import type { NextConfig } from "next";

// Keep the game free of dev overlays and generated workspace instructions.
const config: NextConfig = {
	agentRules: false,
	devIndicators: false,
	experimental: { agentUpgrade: false },
};

export default config;
