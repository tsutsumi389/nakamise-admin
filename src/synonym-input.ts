import type { SynonymContent } from "@nakamise/contracts/search/v1/word_service";

/** 読点か空白で区切った入力を、言葉の一覧にする。 */
export const wordsOf = (input: string): string[] => [...new Set(input.split(/[\s、,，・]+/).filter(Boolean))];

/** 入力を送る形にする。足りなければ、直し方の文を返す。 */
export function readSynonym(same: string, narrower: string): Pick<SynonymContent, "words" | "narrower"> | string {
  const content = { words: wordsOf(same), narrower: wordsOf(narrower) };
  if (content.words.length === 0) return "「同じ意味の言葉」を入れてください";
  if (content.words.length === 1 && content.narrower.length === 0) return "「同じ意味の言葉」をもう1つ足すか、「その中に含まれるもの」を入れてください";
  return content;
}
