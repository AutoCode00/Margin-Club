import { Link } from '../ui/bits';
const ART = [['Camille Corot', 'A Woman Reading', 435991], ['Vincent van Gogh', 'L’Arlésienne: Madame Joseph-Michel Ginoux', 436529], ['Eglon van der Neer', 'The Reader', 437193], ['Fuhiken Tokikaze', 'Woman Reading under a Mosquito Net', 671031], ['Imitator of Johannes Vermeer', 'A Young Woman Reading', 437882], ['François Bonvin', 'A Woman Reading, after Pieter Janssens Elinga', 333797]] as const;
export function Privacy() {
  return <main className="wrap prose"><h1>Privacy</h1>
    <h2>What’s public</h2><p>Your nickname, ink colour, notes, reactions and closing lines are written to BOT Chain next to your wallet address. Anyone can read them and nobody can delete them, including us. “Folded” notes are folded on this site only.</p>
    <h2>What stays in your browser</h2><p>Drafts, the chapters you’ve marked as read, chapters where you’re reading along, and everything in the sample club. Clearing this site’s data removes them.</p>
    <h2>Who else sees something</h2><p>Book searches go to Open Library. When somebody asks for questions, our server reads the club’s notes from the chain and sends them, with nicknames and without wallet addresses, to Anthropic’s Claude. The page talks to BOT Chain’s public server, which sees your IP address as any website does. There are no analytics or ad trackers here.</p>
    <h2>Hiding a note</h2><p>The person who started a club can hide a note on the site. The text stays on the chain.</p>
    <h2>Paintings</h2><p>All from The Metropolitan Museum of Art’s Open Access collection, in the public domain.</p>
    <ul>{ART.map(([who, what, id]) => <li key={id}>{who}, <a href={`https://www.metmuseum.org/art/collection/search/${id}`} target="_blank" rel="noreferrer">{what}</a></li>)}</ul>
    <Link to="/" className="pill pill-olive">Back to the start</Link></main>;
}
