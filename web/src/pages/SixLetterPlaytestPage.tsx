import { useReducer } from "react";
import { SixLetterPageLayout } from "../features/sixLetter/SixLetterPageLayout";
import { startRound, updateRound } from "../features/sixLetter/round";

export default function SixLetterPlaytestPage() {
  const [round, dispatch] = useReducer(updateRound, undefined, () => startRound());
  return <SixLetterPageLayout game={{ round, dispatch, animateWin: true }} />;
}
