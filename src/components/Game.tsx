import { useGame } from '../hooks/useGame'
import type { Identity } from '../hooks/useGame'
import { PlayersPanel } from './PlayersPanel'
import { StoryBoard } from './StoryBoard'
import { CharacterPanel } from './CharacterPanel'
import { FreeInput } from './FreeInput'
import { DiscussionBox } from './DiscussionBox'
import { LootPanel } from './LootPanel'

interface GameProps {
  identity: Identity
}

export function Game({ identity }: GameProps) {
  const game = useGame(identity)

  if (!game.view) {
    return <div className="loading">Connecting…</div>
  }

  return (
    <div className="game-layout">
      <div className="conn-status">
        <span className={`dot ${game.connected ? 'connected' : 'disconnected'}`} />
        {game.connected ? 'connected' : 'reconnecting…'}
      </div>

      <div className="row-top">
        <PlayersPanel self={game.view.self} party={game.view.party} inputStatus={game.inputStatus} />
        <StoryBoard storyLog={game.storyLog} phase={game.phase} />
        <CharacterPanel self={game.view.self} party={game.view.party} />
      </div>

      {game.phase === 'LOOT' && (
        <LootPanel items={game.droppedItems} deadline={game.windowDeadline} onClaim={game.claimLoot} />
      )}

      {game.phase === 'ENDED' && game.runEnded && (
        <section className="panel run-ended">
          <h2>Run Ended — {game.runEnded.outcome}</h2>
          <p>{game.runEnded.summaryPlain}</p>
        </section>
      )}

      <div className="row-bottom">
        <FreeInput
          phase={game.phase}
          deadline={game.windowDeadline}
          onSubmit={game.submitAction}
          onPass={game.passTurn}
          error={game.actionError}
        />
        <DiscussionBox messages={game.discussionMessages} onSend={game.sendDiscussion} />
      </div>
    </div>
  )
}
