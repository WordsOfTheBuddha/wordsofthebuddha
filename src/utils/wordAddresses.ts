/** The generated word addresses, for pages, middleware and the bottom drawer. */

import data from "../../generated/word-addresses.json";
import { wordAddressBook, type WordAddresses } from "./wordAddress";

export const wordAddresses = wordAddressBook(data as WordAddresses);
