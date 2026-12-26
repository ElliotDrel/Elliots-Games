import type { NextConfig } from "next";

const config: NextConfig = {
	devIndicators: false,
	turbopack: { root: process.cwd() },
	agentRules: false,
	experimental: { agentUpgrade: false, agentFeedback: false },
};
export default config;
