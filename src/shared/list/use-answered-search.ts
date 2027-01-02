import { useState } from "react";

/** While other results load, the old rows keep the words of the search they answer. */
export const useAnsweredSearch = <Search>(search: Search, isPlaceholderData: boolean): Search => {
  const [answered, setAnswered] = useState(search);
  if (!isPlaceholderData && answered !== search) setAnswered(search);
  return isPlaceholderData ? answered : search;
};
