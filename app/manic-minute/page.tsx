import { GameHelp } from "@/components/game-help/GameHelp";
import About from "@/games/manic-minute/components/About";
import Game from "@/games/manic-minute/components/Game";

export default function Page() {
	return <Game about={<GameHelp game="manic-minute" rules={<About />} />} />;
}
