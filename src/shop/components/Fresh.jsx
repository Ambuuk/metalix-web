import { useLocation } from 'react-router';

// Starts the page anew on every visit: another print, or its own menu link, must not keep the last choices.
export default function Fresh({ page: Page }) {
  return <Page key={useLocation().key} />;
}
