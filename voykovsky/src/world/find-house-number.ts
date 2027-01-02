/** Number at the end of an address, such as 5, 12a or 8-10; nothing for a house that only has a name */
export function findHouseNumber(address: string | undefined) {
  return address?.match(/\d+\s?[a-z]?(\s?[-–/]\s?\d+[a-z]?)?$/i)?.[0].replaceAll(' ', '')
}
