import { useReducer } from "react";
import { SixLetterGame } from "../features/sixLetter/SixLetterGame";
import { startRound, updateRound } from "../features/sixLetter/round";

export default function SixLetterPlaytestPage() {
  const [round, dispatch] = useReducer(updateRound, undefined, () => startRound());
  return <SixLetterGame round={round} dispatch={dispatch} />;
}
