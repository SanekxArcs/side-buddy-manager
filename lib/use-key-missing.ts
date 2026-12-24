import { useEffect, useState } from 'react';

/** Whether no Gemini key is saved; false until that is known, so nothing flashes. */
export function useKeyMissing() {
  const [missing, setMissing] = useState(false);
  useEffect(() => {
    const read = () =>
      void chrome.storage.local
        .get('nestedAI')
        .then((v) => setMissing(!(v.nestedAI as { apiKey?: string } | undefined)?.apiKey));
    read();
    chrome.storage.onChanged.addListener(read);
    return () => chrome.storage.onChanged.removeListener(read);
  }, []);
  return missing;
}
