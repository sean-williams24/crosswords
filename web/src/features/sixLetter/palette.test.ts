import { readFileSync } from "node:fs";
import { parse } from "postcss";

it("shares Living Coral between gameplay, keyboard, instructions and Home previews in both themes", () => {
  const styles = parse(readFileSync("src/features/sixLetter/sixLetter.css", "utf8"));
  const paletteSelector = ":is(.six-letter-page, .home-game-preview--decifr)";
  const coralDeclarations: string[] = [];
  styles.walkDecls("--six-letter-elsewhere", (declaration) => {
    expect(declaration.parent).toMatchObject({ selector: paletteSelector });
    coralDeclarations.push(declaration.value);
  });
  expect(coralDeclarations).toEqual(["#ff6f61"]);

  const feedbackFills: string[] = [];
  styles.walkRules(`${paletteSelector} [data-feedback="elsewhere"]`, (rule) => {
    rule.walkDecls("background", ({ value }) => { feedbackFills.push(value); });
  });
  expect(feedbackFills).toEqual(["var(--six-letter-elsewhere)"]);
});
