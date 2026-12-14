# Aurelion Tactics: The Sunken Crown

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/a2nk/bounty-aurelion-tactics/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/a2nk/bounty-aurelion-tactics/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

**AANX CODE** presents an original, offline-first tactics campaign set across the drowned Aurelion archipelago. Five oathbound heroes fight the Hollow Court through three missions, where a shrine, a strip of saltwood, or a narrow causeway can decide the tide.

Play with desktop Chrome by running `node serve.ts` and opening `http://localhost:8080`. The entire game is static under `game/`; it makes no network requests and uses no downloaded images, typefaces, audio, or libraries. To build the submission bundle, run `MAKEFUN_OUTPUT_DIR=out node main.ts`.

## How to play

Select one of the five heroes on the field. Lit green tiles show movement; red tiles show attack reach. A move and an attack each use one action point. Select **Measured Strike** or one of the unit's two Oath Arts, then click a valid target. Hover a foe to see damage, hit chance, cover, and combo bonuses. Heroes regain two action points at the start of each round; press **End Turn** or **Space** to let the Hollow Court act.

| Input | Action |
| --- | --- |
| Mouse | Select units, move, choose an art, attack |
| WASD / arrow keys | Move the battlefield cursor |
| 1 / 2 | Cast either Oath Art |
| Q | Choose Measured Strike |
| U | Undo a move before taking another action |
| Escape | Cancel a target / undo a move / pause |
| H / ? | Open the field manual |
| Space / Enter | End the round |
| Sound button | Toggle generated WebAudio ambience and effects |

## The oathbound

- **Kael Veyr — Ember Knight:** Solar Arc cleaves and burns; Cinder Rush closes distance. Fire on a Wet foe erupts into a steam burst, and a rooted foe suffers extra cleave damage.
- **Vesper Thorne — Thorn Ranger:** Briar Pin roots; Glassline marks a target for a more accurate, harder follow-up.
- **Neris Vale — Tidecaller:** Undertow repositions and wets; Rising Break washes a short line. Shallow water costs her no extra movement.
- **Brann Oathstone — Stone Warden:** Bastion shields an ally and redirects nearby strikes; Stonewake staggers foes and draws their attention.
- **Solenne Ardent — Dawn Cleric:** Mending Light heals and cleanses; Dawnbrand smites marked shadows.

Saltwood grants ranged cover. High ground adds range and accuracy. Drowned ruins restore energy, Tide Shrines heal and empower their captor, and ember vents scorch anyone who ends a turn there. Root, Wet, Burn, Mark, Shield, guard, flanks, and terrain all appear in the battlefield feedback.

## Campaign

1. **The Bell Beneath:** claim both Tide Shrines and rout the Hollow Captain.
2. **The Lantern Causeway:** guide an oathbound hero and the relic to the sea gate, then hold through the rising tide.
3. **The Crownless Throne:** defeat Regent Varkesh, whose dark tide can reach a clustered party.

Each mission has a win condition, a defeat state, restart, and forward campaign progression. Use the battle log and initiative track to follow the opposing phase.

## Built with

Original Canvas-drawn battlefield and silhouettes, DOM command panels, hand-authored tactical rules, and synthesized WebAudio. Deterministic render scenarios are available at `?shot=cover`, `?shot=combo`, `?shot=boss`, and `?shot=victory`; each uses the game renderer and live game state.

**Aanx Code** · [aanx.is-a.dev](https://aanx.is-a.dev) · [GitHub bounty work](https://github.com/a2nk/aanx-code-bounties)
