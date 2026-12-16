/**
 * Keeps the fish book (DESIGN §8): records meetings and plays reported by the creatures, saves
 * the progress, tells the creatures which species are already met and which are friends, and
 * tells the UI when something new happened.
 */
import { GameEvents, type GameContext } from '../app/context.ts';
import { celebrationDue, recordMet, recordPlayed, starsOf, type BookChange } from '../core/book.ts';
import type { SpeciesDef } from '../core/content/schema.ts';
import { CREATURES } from '../config/tuning.ts';
import type { CreatureSystem } from './CreatureSystem.ts';

export class BookKeeper {
  readonly ids: string[];

  constructor(
    private readonly ctx: GameContext,
    private readonly species: readonly SpeciesDef[],
  ) {
    this.ids = species.map((s) => s.id);
  }

  /** Pushes the book state into the creatures (met species are not reported again). */
  sync(creatures: CreatureSystem): void {
    this.species.forEach((sp, i) => {
      const st = starsOf(this.ctx.save.book[sp.id], CREATURES.friendPlays);
      creatures.setKnown(i, st.met, st.friend);
    });
  }

  met(kind: number): BookChange | null {
    const id = this.ids[kind];
    if (!id) return null;
    const change = recordMet(this.ctx.save, id);
    if (change.newSpecies) this.changed(id, true);
    return change;
  }

  played(kind: number): BookChange | null {
    const id = this.ids[kind];
    if (!id) return null;
    const change = recordPlayed(this.ctx.save, id, CREATURES.friendPlays);
    this.changed(id, change.newStar);
    return change;
  }

  isFriend(kind: number): boolean {
    const id = this.ids[kind];
    return !!id && starsOf(this.ctx.save.book[id], CREATURES.friendPlays).friend;
  }

  celebrationDue(): boolean {
    return celebrationDue(this.ctx.save, this.ids, CREATURES.friendPlays);
  }

  markCelebrated(): void {
    this.ctx.save.celebrated = this.ids.length;
    this.ctx.persist();
  }

  private changed(id: string, isNew: boolean): void {
    this.ctx.persist();
    this.ctx.events.emit(GameEvents.BOOK_CHANGED, id, isNew);
  }
}
