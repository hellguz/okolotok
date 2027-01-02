import place from 'place-data'

/** What the browser keeps for this place alone. The storage is only asked for when it is needed, as workers have none */
class PlaceItems {
  private readonly find: () => Storage

  constructor(find: () => Storage) {
    this.find = find
  }

  getItem(key: string) {
    return this.find().getItem(place.storage + key)
  }

  setItem(key: string, value: string) {
    this.find().setItem(place.storage + key, value)
  }

  removeItem(key: string) {
    this.find().removeItem(place.storage + key)
  }
}

/** Stays for the next visit */
export const localItems = new PlaceItems(() => localStorage)
/** Goes with the tab */
export const sessionItems = new PlaceItems(() => sessionStorage)
