import { ROUTES } from '../shop/data/content';

/** The product list's last address (with its filters), so leaving the editor returns to the same view. */
let lastSearch = '';

export const rememberListSearch = (search: string) => {
  lastSearch = search;
};

export const listAddress = () => ROUTES.admin + lastSearch;
