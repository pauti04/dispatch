import Story from "./Story.jsx";

/** The edition's stories in reading order, each with its beat, and the one that leads the page. */
export function layOut(brief) {
  const stories = brief.sections.flatMap((sec) => sec.stories.map((st) => ({ ...st, topic: sec.topic })));
  const pick = stories.find((st) => st.ref === brief.editor_pick);
  const lead = pick || stories[0];
  return { lead, isPick: Boolean(pick), rest: stories.filter((st) => st !== lead) };
}

/**
 * Three columns over the fold: the lead in the middle with two stories under it, two more down the
 * right, and `rail` on the left. `children` sits between the lead and the stories under it.
 */
export default function FrontPage({ lead, isPick, rest, rail, storyProps = () => ({}), children }) {
  const beside = rest.slice(0, 2);
  const under = rest.slice(2, 4);
  const oneStory = (st) => <Story key={st.ref} story={st} topic={st.topic} {...storyProps(st)} />;
  return (
    <div className="front">
      <div className="front-lead">
        <Story story={lead} topic={lead.topic} lead isPick={isPick} {...storyProps(lead)} />
        {children}
        {under.length > 0 && <div className="front-under">{under.map(oneStory)}</div>}
      </div>
      {beside.length > 0 && <div className="front-side">{beside.map(oneStory)}</div>}
      <div className="front-rail">{rail}</div>
    </div>
  );
}
