import type { SolidBox } from '../../player/find-way-off'
import type { TramPlace, TramTraffic } from './tram-traffic'

/** The bodies of all trams as boxes that stop the visitor; none while the layer of the trams is switched off */
export class TramSolids {
  private readonly trams: TramPlace[] = []

  constructor(private readonly traffic: Pick<TramTraffic, 'readAt'>) {}

  /** Writes the boxes as the trams are now into the list, whose entries are used again by the next call */
  write(out: SolidBox[]) {
    out.length = 0
    const count = this.traffic.readAt({ out: this.trams })
    for (let i = 0; i < count; i++) for (const box of this.trams[i].boxes) out.push(box)
  }
}
