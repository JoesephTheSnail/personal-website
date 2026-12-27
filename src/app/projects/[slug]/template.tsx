/** A template remounts on every navigation, so the entrance replays for each project page. */
export default function ProjectTemplate({ children }: { children: React.ReactNode }) {
  return <div className="project-enter">{children}</div>;
}
