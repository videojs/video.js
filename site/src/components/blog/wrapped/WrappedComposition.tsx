import type { ReactNode } from 'react';

import { getCardTimings, type TimedCard, WRAPPED_CARDS, type WrappedCard, type WrappedCardId } from './cards';
import type { Entrance } from './timeline';

import css from './composition.css?raw';

type Card<Id extends WrappedCardId> = TimedCard<Extract<WrappedCard, { id: Id }>>;

/** Data attributes for an entrance motion `at` seconds into the card; see `timeline.ts`. */
function enter(kind: Entrance, at = 0, dur?: number) {
  // React leaves out an attribute whose value is undefined, so the timeline's default length applies.
  return { 'data-enter': kind, 'data-at': at, 'data-dur': dur };
}

/** Data attributes for a number that counts up `at` seconds into the card. */
function count(to: number, at = 0, { from = 0, dur = 1.4, decimals = 0 } = {}) {
  return { 'data-count-to': to, 'data-count-from': from, 'data-at': at, 'data-dur': dur, 'data-decimals': decimals };
}

function Clip({ card, row = false, children }: { card: TimedCard; row?: boolean; children: ReactNode }) {
  // Every card but the first fades in over the one before it; the intro is the poster frame, so it starts visible.
  const fadeIn = card.start > 0 ? enter('fade', 0, 0.3) : {};

  return (
    <section
      className={`clip wrapped-card wrapped-card--${card.id}${row ? ' wrapped-row' : ''}`}
      data-start={card.start}
      data-duration={card.duration}
      data-track-index={1}
      {...fadeIn}
    >
      {children}
    </section>
  );
}

function Intro({ card }: { card: Card<'intro'> }) {
  return (
    <Clip card={card}>
      <div className="wrapped-decor wrapped-shape wrapped-intro-ring" {...enter('drift')} />
      <div className="wrapped-decor wrapped-shape wrapped-intro-dot" {...enter('drift')} />
      <div className="wrapped-decor wrapped-shape wrapped-intro-sun" />
      <p className="wrapped-title">{card.title}</p>
      <p className="wrapped-eyebrow">{card.eyebrow}</p>
      <p className="wrapped-note">{card.body}</p>
    </Clip>
  );
}

function Version({ card }: { card: Card<'version'> }) {
  return (
    <Clip card={card} row>
      <p className="wrapped-huge" {...enter('pop', 0.2, 0.8)}>
        {card.value}
      </p>
      <div className="wrapped-version-copy">
        <p className="wrapped-eyebrow" {...enter('rise', 0.1)}>
          {card.eyebrow}
        </p>
        <ol className="wrapped-steps">
          {card.steps.map((step, index) => (
            <li key={step} {...enter('slide', 0.7 + index * 0.55)}>
              {step}
            </li>
          ))}
        </ol>
      </div>
    </Clip>
  );
}

function Commits({ card }: { card: Card<'commits'> }) {
  const max = Math.max(...card.months.map((month) => month.value));

  return (
    <Clip card={card}>
      <p className="wrapped-eyebrow" {...enter('rise', 0.1)}>
        {card.eyebrow}
      </p>
      <div className="wrapped-head">
        <p className="wrapped-huge" {...count(card.value, 0.2, { dur: 1.8 })}>
          {card.value.toLocaleString('en-US')}
        </p>
        <p className="wrapped-unit" {...enter('rise', 0.4)}>
          {card.unit}
        </p>
      </div>
      <p className="wrapped-note" {...enter('rise', 0.8)}>
        {card.body}
      </p>
      <div className="wrapped-pinned wrapped-bars">
        {card.months.map((month, index) => {
          const peak = 'peak' in month ? month.peak : undefined;

          return (
            <div key={index} className={`wrapped-bar${peak ? ' wrapped-bar--peak' : ''}`}>
              <div
                className="wrapped-bar-fill"
                style={{ height: `${(month.value / max) * 100}%` }}
                {...enter('grow-y', 1.2 + index * 0.12, 0.6)}
              >
                {peak ? (
                  <span className="wrapped-bar-peak" {...enter('fade', 3, 0.5)}>
                    {peak}
                  </span>
                ) : null}
              </div>
              <span className="wrapped-bar-label">{month.label}</span>
            </div>
          );
        })}
      </div>
    </Clip>
  );
}

function BusiestDay({ card }: { card: Card<'busiest-day'> }) {
  return (
    <Clip card={card}>
      <div className="wrapped-decor wrapped-greetings" aria-hidden="true">
        {card.greetings.map((greeting, index) => (
          <span key={greeting} className="wrapped-greeting" {...enter('pop', 1 + index * 0.25)}>
            {greeting}
          </span>
        ))}
      </div>
      <p className="wrapped-eyebrow" {...enter('rise', 0.1)}>
        {card.eyebrow}
      </p>
      <p className="wrapped-title" {...enter('rise', 0.3)}>
        {card.title}
      </p>
      <p className="wrapped-body" {...enter('rise', 0.9)}>
        {card.body}
      </p>
      <p className="wrapped-note" {...enter('rise', 2.6)}>
        <strong>{card.note}</strong>
      </p>
    </Clip>
  );
}

function Act({ card }: { card: Card<'act-1' | 'act-2' | 'act-3'> }) {
  return (
    <Clip card={card}>
      <div className="wrapped-decor wrapped-shape wrapped-act-ring" {...enter('drift')} />
      <p className="wrapped-eyebrow" {...enter('rise', 0.1)}>
        {card.eyebrow}
      </p>
      <p className="wrapped-title" {...enter('pop', 0.3, 0.8)}>
        {card.title}
      </p>
    </Clip>
  );
}

function DayZero({ card }: { card: Card<'day-zero'> }) {
  const last = Math.max(...card.milestones.map((milestone) => milestone.day));

  return (
    <Clip card={card}>
      <p className="wrapped-eyebrow" {...enter('rise', 0.1)}>
        {card.eyebrow}
      </p>
      <p className="wrapped-commit" {...enter('pop', 0.4, 0.8)}>
        {card.commit}
      </p>
      <p className="wrapped-note" {...enter('rise', 1)}>
        {card.body}
      </p>
      <div className="wrapped-pinned wrapped-timeline">
        <div className="wrapped-timeline-line" {...enter('grow-x', 1.6, 2.4)} />
        {card.milestones.map((milestone) => {
          const at = 1.6 + (milestone.day / last) * 2.4;

          return (
            <div
              key={milestone.label}
              className="wrapped-milestone"
              style={{ left: `${(milestone.day / last) * 100}%` }}
              {...enter('pop', at, 0.5)}
            >
              <span className="wrapped-milestone-label">{milestone.label}</span>
              <span className="wrapped-milestone-day">Day {milestone.day}</span>
            </div>
          );
        })}
      </div>
    </Clip>
  );
}

/** A single big number that counts up, with its unit and a line or two of context. */
function Stat({ card }: { card: Card<'pace' | 'channel' | 'docs'> }) {
  return (
    <Clip card={card}>
      <p className="wrapped-eyebrow" {...enter('rise', 0.1)}>
        {card.eyebrow}
      </p>
      <div className="wrapped-head">
        <p className="wrapped-huge" {...count(card.value, 0.2, { dur: 1.8 })}>
          {card.value.toLocaleString('en-US')}
        </p>
        <p className="wrapped-unit" {...enter('rise', 0.5)}>
          {card.unit}
        </p>
      </div>
      <p className="wrapped-body" {...enter('rise', 2)}>
        {card.body}
      </p>
      {'note' in card ? (
        <p className="wrapped-note" {...enter('rise', 3)}>
          {card.note}
        </p>
      ) : null}
    </Clip>
  );
}

function BetaEve({ card }: { card: Card<'beta-eve'> }) {
  return (
    <Clip card={card}>
      <p className="wrapped-eyebrow" {...enter('rise', 0.1)}>
        {card.eyebrow}
      </p>
      <p className="wrapped-title" {...enter('rise', 0.3)}>
        {card.title}
      </p>
      <p className="wrapped-body" {...enter('rise', 0.9)}>
        {card.body}
      </p>
      <p className="wrapped-stamp" {...enter('pop', 1.8, 0.5)}>
        {card.stamp}
      </p>
      <p className="wrapped-note" {...enter('rise', 3.4)}>
        {card.note}
      </p>
    </Clip>
  );
}

function Meetings({ card }: { card: Card<'meetings'> }) {
  return (
    <Clip card={card}>
      <p className="wrapped-eyebrow" {...enter('rise', 0.1)}>
        {card.eyebrow}
      </p>
      <div className="wrapped-head">
        <p className="wrapped-huge" {...count(card.value, 0.2, { dur: 1.4 })}>
          {card.value}
        </p>
        <p className="wrapped-unit" {...enter('rise', 0.5)}>
          {card.unit}
        </p>
      </div>
      <ul className="wrapped-chips">
        {card.rituals.map((ritual, index) => (
          <li key={ritual} className="wrapped-chip" {...enter('pop', 1.4 + index * 0.35, 0.5)}>
            {ritual}
          </li>
        ))}
      </ul>
    </Clip>
  );
}

/** Horizontal bars, scaled to the largest value, that grow in one after another. */
function CompareBars({ bars, unit = '' }: { bars: readonly { label: string; value: number }[]; unit?: string }) {
  const max = Math.max(...bars.map((bar) => bar.value));

  return (
    <ol className="wrapped-compare">
      {bars.map((bar, index) => (
        <li key={bar.label} className="wrapped-compare-row" {...enter('fade', 0.8 + index * 0.6, 0.3)}>
          <span className="wrapped-compare-label">{bar.label}</span>
          <span
            className="wrapped-compare-bar"
            style={{ width: `${(bar.value / max) * 100}%` }}
            {...enter('grow-x', 0.9 + index * 0.6, 0.9)}
          >
            <span className="wrapped-compare-value">
              {bar.value}
              {unit}
            </span>
          </span>
        </li>
      ))}
    </ol>
  );
}

function Overtime({ card }: { card: Card<'overtime'> }) {
  return (
    <Clip card={card}>
      <p className="wrapped-eyebrow" {...enter('rise', 0.1)}>
        {card.eyebrow}
      </p>
      <p className="wrapped-title" {...enter('rise', 0.3)}>
        {card.title}
      </p>
      <CompareBars bars={card.bars} unit=" min" />
      <p className="wrapped-note" {...enter('rise', 3.2)}>
        {card.note}
      </p>
      <p className="wrapped-event" {...enter('slide', 4)}>
        {card.event}
      </p>
    </Clip>
  );
}

function GaButton({ card }: { card: Card<'ga-button'> }) {
  return (
    <Clip card={card}>
      <div className="wrapped-decor wrapped-ga-button" aria-hidden="true" {...enter('pop', 2.6, 0.6)}>
        {card.button}
      </div>
      <p className="wrapped-eyebrow" {...enter('rise', 0.1)}>
        {card.eyebrow}
      </p>
      <p className="wrapped-body" {...enter('rise', 0.4)}>
        {card.body}
      </p>
      <p className="wrapped-event wrapped-event--large" {...enter('slide', 1.2)}>
        {card.event}
      </p>
    </Clip>
  );
}

function Tests({ card }: { card: Card<'tests'> }) {
  return (
    <Clip card={card}>
      <p className="wrapped-eyebrow" {...enter('rise', 0.1)}>
        {card.eyebrow}
      </p>
      <div className="wrapped-head">
        <p className="wrapped-huge" {...count(card.value, 0.2, { dur: 1.6 })}>
          {card.value.toLocaleString('en-US')}
        </p>
        <p className="wrapped-unit" {...enter('rise', 0.5)}>
          {card.unit}
        </p>
      </div>
      <p className="wrapped-note" {...enter('rise', 1.4)}>
        {card.body}
      </p>
      <CompareBars bars={card.bars} unit={card.barUnit} />
    </Clip>
  );
}

function Adapters({ card }: { card: Card<'adapters'> }) {
  return (
    <Clip card={card}>
      <p className="wrapped-eyebrow" {...enter('rise', 0.1)}>
        {card.eyebrow}
      </p>
      <div className="wrapped-head">
        <p className="wrapped-huge" {...count(card.value, 0.2, { dur: 1 })}>
          {card.value}
        </p>
        <p className="wrapped-unit" {...enter('rise', 0.4)}>
          {card.unit}
        </p>
      </div>
      <ul className="wrapped-chips">
        {card.adapters.map((adapter, index) => (
          <li key={adapter} className="wrapped-chip" {...enter('pop', 0.8 + index * 0.12, 0.5)}>
            {adapter}
          </li>
        ))}
        <li className="wrapped-chip wrapped-chip--highlight" {...enter('pop', 3.2, 0.6)}>
          {card.highlight}
        </li>
        <li className="wrapped-chip-note" {...enter('fade', 3.6)}>
          {card.highlightNote}
        </li>
      </ul>
    </Clip>
  );
}

function Collaborator({ card }: { card: Card<'collaborator'> }) {
  const lit = Math.round(card.share * 100);

  return (
    <Clip card={card} row>
      <div className="wrapped-collab-copy">
        <p className="wrapped-eyebrow" {...enter('rise', 0.1)}>
          {card.eyebrow}
        </p>
        <p className="wrapped-title" {...enter('pop', 0.4)}>
          {card.title}
        </p>
        <p className="wrapped-body" {...enter('rise', 1)}>
          {card.body}
        </p>
        <p className="wrapped-note" {...enter('rise', 3)}>
          {card.note}
        </p>
      </div>
      <div className="wrapped-dots" aria-hidden="true">
        {Array.from({ length: 100 }, (_, index) => {
          // Spread the lit dots through the grid, one in every four.
          const isLit = index % 4 === 1 && Math.floor(index / 4) < lit;

          return (
            <span
              key={index}
              className={`wrapped-dot${isLit ? ' wrapped-dot--lit' : ''}`}
              {...enter('pop', 0.6 + index * 0.02 + (isLit ? 1.4 : 0), 0.4)}
            />
          );
        })}
      </div>
    </Clip>
  );
}

function HackerNews({ card }: { card: Card<'hacker-news'> }) {
  return (
    <Clip card={card}>
      <div className="wrapped-decor wrapped-hn-badge" aria-hidden="true" {...enter('spin', 0.3, 0.8)}>
        Y
      </div>
      <p className="wrapped-eyebrow" {...enter('rise', 0.1)}>
        {card.eyebrow}
      </p>
      <p className="wrapped-huge" {...count(card.value, 0.3, { dur: 1.6 })}>
        {card.value}
      </p>
      <p className="wrapped-unit" {...enter('rise', 0.6)}>
        {card.unit}
      </p>
      <p className="wrapped-body" {...enter('rise', 2)}>
        {card.body}
      </p>
    </Clip>
  );
}

const STAR_POSITIONS = [
  [1500, 140],
  [1700, 380],
  [1380, 560],
  [1660, 780],
  [1180, 860],
  [1200, 220],
] as const;

function Stars({ card }: { card: Card<'stars'> }) {
  return (
    <Clip card={card}>
      {STAR_POSITIONS.map(([left, top], index) => (
        <span
          key={index}
          className="wrapped-decor wrapped-star"
          aria-hidden="true"
          style={{ left, top }}
          {...enter('pop', 0.4 + index * 0.2)}
        >
          ★
        </span>
      ))}
      <p className="wrapped-eyebrow" {...enter('rise', 0.1)}>
        {card.eyebrow}
      </p>
      <p className="wrapped-huge" {...count(card.value, 0.2, { from: card.from, dur: 2 })}>
        {card.value.toLocaleString('en-US')}
      </p>
      <p className="wrapped-unit" {...enter('rise', 0.5)}>
        {card.unit}
      </p>
      <p className="wrapped-body" {...enter('rise', 2.2)}>
        {card.body}
      </p>
    </Clip>
  );
}

function Downloads({ card }: { card: Card<'downloads'> }) {
  return (
    <Clip card={card}>
      <p className="wrapped-eyebrow" {...enter('rise', 0.1)}>
        {card.eyebrow}
      </p>
      <p className="wrapped-huge" {...count(card.value, 0.3, { dur: 1.6, decimals: 1 })}>
        {card.value}
      </p>
      <p className="wrapped-unit" {...enter('rise', 0.6)}>
        {card.unit}
      </p>
      <p className="wrapped-body" {...enter('rise', 2.2)}>
        {card.body}
      </p>
      <p className="wrapped-secondary" {...enter('pop', 2.7, 0.7)}>
        {card.secondary}
      </p>
    </Clip>
  );
}

function MovingDay({ card }: { card: Card<'moving-day'> }) {
  return (
    <Clip card={card}>
      <p className="wrapped-eyebrow" {...enter('rise', 0.1)}>
        {card.eyebrow}
      </p>
      <p className="wrapped-title" {...enter('rise', 0.3)}>
        {card.title}
      </p>
      <div className="wrapped-move">
        <span className="wrapped-move-from" {...enter('fade', 1)}>
          {card.from}
        </span>
        <span {...enter('slide', 1.6)}>→</span>
        <span className="wrapped-move-to" {...enter('slide', 1.9)}>
          {card.to}
        </span>
      </div>
      <p className="wrapped-body" {...enter('rise', 2.8)}>
        {card.body}
      </p>
    </Clip>
  );
}

function Friends({ card }: { card: Card<'friends'> }) {
  return (
    <Clip card={card}>
      <p className="wrapped-eyebrow" {...enter('rise', 0.1)}>
        {card.eyebrow}
      </p>
      <ul className="wrapped-friends">
        {card.friends.map((friend, index) => (
          <li key={friend} className="wrapped-friend" {...enter('rise', 0.6 + index * 0.6)}>
            {friend}
          </li>
        ))}
      </ul>
    </Clip>
  );
}

function Documentary({ card }: { card: Card<'documentary'> }) {
  return (
    <Clip card={card}>
      <div className="wrapped-decor wrapped-film wrapped-film--top" aria-hidden="true" {...enter('drift')} />
      <div className="wrapped-decor wrapped-film wrapped-film--bottom" aria-hidden="true" {...enter('drift')} />
      <p className="wrapped-eyebrow" {...enter('rise', 0.1)}>
        {card.eyebrow}
      </p>
      <p className="wrapped-title" {...enter('pop', 0.5, 0.9)}>
        {card.title}
      </p>
      <p className="wrapped-note" {...enter('rise', 1.5)}>
        {card.body}
      </p>
    </Clip>
  );
}

function ShipDay({ card }: { card: Card<'ship-day'> }) {
  const max = Math.max(...card.days.map((day) => day.value));

  return (
    <Clip card={card}>
      <p className="wrapped-eyebrow" {...enter('rise', 0.1)}>
        {card.eyebrow}
      </p>
      <p className="wrapped-title" {...enter('rise', 0.3)}>
        {card.title}
      </p>
      <p className="wrapped-note" {...enter('rise', 3)}>
        {card.note}
      </p>
      <div className="wrapped-pinned wrapped-days">
        {card.days.map((day, index) => (
          <div key={day.label} className={`wrapped-bar wrapped-day${day.value === max ? ' wrapped-day--top' : ''}`}>
            <div
              className="wrapped-bar-fill"
              style={{ height: `${(day.value / max) * 100}%` }}
              {...enter('grow-y', 0.9 + index * 0.15, 0.7)}
            />
            <span className="wrapped-bar-label">{day.label}</span>
          </div>
        ))}
      </div>
    </Clip>
  );
}

function Outro({ card }: { card: Card<'outro'> }) {
  return (
    <Clip card={card}>
      <p className="wrapped-eyebrow" {...enter('fade', 0.1)}>
        {card.credit}
      </p>
      <p className="wrapped-title" {...enter('rise', 0.2)}>
        {card.title}
      </p>
      <ul className="wrapped-summary">
        {card.summary.map((item, index) => (
          <li key={item.label} className="wrapped-summary-item" {...enter('rise', 0.8 + index * 0.3)}>
            <span className="wrapped-summary-label">{item.label}</span>
            <span className="wrapped-summary-value">{item.value}</span>
          </li>
        ))}
      </ul>
      <p className="wrapped-signoff" {...enter('pop', 2.6)}>
        {card.signoff}
      </p>
    </Clip>
  );
}

function renderCard(card: TimedCard): ReactNode {
  switch (card.id) {
    case 'intro':
      return <Intro key={card.id} card={card} />;
    case 'act-1':
    case 'act-2':
    case 'act-3':
      return <Act key={card.id} card={card} />;
    case 'day-zero':
      return <DayZero key={card.id} card={card} />;
    case 'pace':
    case 'channel':
    case 'docs':
      return <Stat key={card.id} card={card} />;
    case 'commits':
      return <Commits key={card.id} card={card} />;
    case 'beta-eve':
      return <BetaEve key={card.id} card={card} />;
    case 'meetings':
      return <Meetings key={card.id} card={card} />;
    case 'overtime':
      return <Overtime key={card.id} card={card} />;
    case 'ga-button':
      return <GaButton key={card.id} card={card} />;
    case 'ship-day':
      return <ShipDay key={card.id} card={card} />;
    case 'collaborator':
      return <Collaborator key={card.id} card={card} />;
    case 'version':
      return <Version key={card.id} card={card} />;
    case 'adapters':
      return <Adapters key={card.id} card={card} />;
    case 'busiest-day':
      return <BusiestDay key={card.id} card={card} />;
    case 'tests':
      return <Tests key={card.id} card={card} />;
    case 'moving-day':
      return <MovingDay key={card.id} card={card} />;
    case 'hacker-news':
      return <HackerNews key={card.id} card={card} />;
    case 'stars':
      return <Stars key={card.id} card={card} />;
    case 'downloads':
      return <Downloads key={card.id} card={card} />;
    case 'friends':
      return <Friends key={card.id} card={card} />;
    case 'documentary':
      return <Documentary key={card.id} card={card} />;
    case 'outro':
      return <Outro key={card.id} card={card} />;
  }
}

/** Every card as one HyperFrames composition: clips laid end to end, styled by the CSS they carry. */
export function WrappedComposition() {
  return (
    <div className="wrapped-composition" data-composition-id="wrapped-2026" data-width={1920} data-height={1080}>
      <style>{css}</style>
      {getCardTimings(WRAPPED_CARDS).map(renderCard)}
    </div>
  );
}
