import { ArrowRight, Info } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "../ui/dialog";

export const CircuitSources = ({ data }) => <Dialog>
  <DialogTrigger asChild><button data-testid="circuit-sources-button"><Info size={12} />2007—2025 ARCHIVE <span> / DATA & CREDITS</span></button></DialogTrigger>
  <DialogContent className="wc-sources-dialog" data-testid="circuit-sources-dialog" data-spatial-interactive>
    <DialogTitle data-testid="circuit-sources-title">Every circuit. Accounted for.</DialogTitle>
    <DialogDescription data-testid="circuit-methodology">{data.methodology}</DialogDescription>
    <p data-testid="circuit-source-attribution">Race classifications: Jolpica F1. Official poles: StatsF1. Circuit layouts: Jules Roy, CC BY 4.0 (color-tinted; geometry unchanged). Country borders and coastlines: Natural Earth 1:50m, public domain. Terrain: Natural Earth III / Tom Patterson, public-domain SRTM-derived topography, via the WebGL Earth public mirror; stylized relief, not to vertical scale. Flags: flag-icons, MIT.</p>
    <div>{Object.entries(data.sources).map(([key, url]) => <a key={key} href={url} target="_blank" rel="noreferrer" data-testid={`circuit-source-${key}`}>{key.toUpperCase()} <ArrowRight size={12} /></a>)}<a href="/world-circuits/detail-manifest.json" target="_blank" rel="noreferrer" data-testid="circuit-source-terrain">TERRAIN <ArrowRight size={12} /></a></div>
    <p data-testid="circuit-cutoff-note">Fixed through the 2025 Abu Dhabi Grand Prix. This is a historical archive, not a live 2026 leaderboard. Includes retired venues; excludes Bahrain's outer loop, which Hamilton did not race.</p>
  </DialogContent>
</Dialog>;