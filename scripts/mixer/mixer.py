"""Mechanics mixer: a thinking tool for new game concepts.

Describes game characteristics as data, combines one option per dimension,
drops nonsense with named constraints, scores what is left on a transparent
rubric and prints a ranked, diverse batch.

    uv run mixer.py                 # top 12
    uv run mixer.py --top 30 --rubric
    uv run mixer.py --only apertus=judge --only problem=calibration
    uv run mixer.py --list          # every option and its ratings

Ratings are 0 to 5 and are opinions. Edit them freely; the point is that the
reasoning is on the page. Rubric, all on a 0 to 5 scale:

    fun        min(fun for a 20-year-old, fun for a 65-year-old), averaged over dims
    data       average data value of the dimensions, plus a bonus when the
               scoring pays for the behaviour the problem needs ("pays" below)
    screens    works on phones and on a shared TV
    feasible   weakest link: a text-only model must be able to do its job
    distinct   distance from the closest of the five existing games
    total      weighted sum (WEIGHTS), out of 100
"""

from __future__ import annotations

import argparse
import itertools
import random
from dataclasses import dataclass, field


@dataclass(frozen=True)
class Opt:
    name: str
    desc: str
    young: int = 3  # fun for a 20-year-old
    old: int = 3  # fun for a 65-year-old
    data: int = 3  # value of the evidence this yields
    screens: int = 3  # phone plus TV fit
    feasible: int = 5  # 5 = trivial with a text-only model, 0 = impossible
    pays: frozenset[str] = field(default_factory=frozenset)  # scoring only: problems it rewards honestly


def o(name, desc, **kw):
    if "pays" in kw:
        kw["pays"] = frozenset(kw["pays"].split())
    return Opt(name, desc, **kw)


# --- the data -------------------------------------------------------------

DIMENSIONS: dict[str, list[Opt]] = {
    "structure": [
        o("everyone_writes", "all players answer the same prompt", young=3, old=4, data=4),
        o("asker_vs_room", "one player sets the challenge, the rest answer", young=4, old=3, data=3),
        o("two_teams", "two teams compete, discuss inside the team", young=4, old=4, data=3, screens=3),
        o("room_vs_apertus", "everyone cooperates against the model", young=3, old=4, data=3),
        o("local_expert", "one player is the expert of the round, the rest guess or judge", young=3, old=4, data=4),
    ],
    "hiding": [
        o("hidden_author", "who or what wrote an answer is secret until the reveal", young=4, old=4, data=4),
        o("hidden_truth", "the real answer is concealed among decoys", young=4, old=4, data=3),
        o("secret_role", "one player or Apertus holds a hidden role", young=5, old=3, data=3, screens=3),
        o("sealed_bets", "everyone commits at once, then all is shown", young=3, old=4, data=4),
        o("open", "nothing is hidden", young=2, old=3, data=2),
    ],
    "scoring": [
        o("fool_the_room", "points when the room believes your answer", young=4, old=4, data=4, pays="dialect tone cultural"),
        o("match_the_crowd", "points for saying what others say", young=3, old=5, data=4, pays="cultural regional_bias"),
        o("calibrated_bets", "bet your confidence, proper scoring rule", young=3, old=3, data=5, pays="calibration"),
        o("accuracy_distance", "closer to the truth scores more", young=3, old=4, data=4, pays="dialect regional_bias translation image_grounding"),
        o("catch_the_bot", "points for spotting the model", young=4, old=4, data=3, pays="tone"),
        o("stump_the_model", "points when humans succeed and Apertus fails", young=5, old=4, data=4, feasible=4, pays="cultural dialect"),
        o("rank_agreement", "points for ranking like the crowd", young=2, old=4, data=4, pays="tone translation cultural"),
    ],
    "apertus": [
        o("player", "answers like a local, in the same box as humans", young=4, old=4, data=4),
        o("judge", "rates or ranks human answers", young=3, old=3, data=4, feasible=4),
        o("oracle", "gives its guess or probabilities, shown at the reveal", young=4, old=4, data=5),
        o("saboteur", "subtly corrupts a human text; humans find the damage", young=5, old=3, data=4, feasible=3),
        o("translator", "carries a text through languages", young=3, old=4, data=3),
        o("describer", "writes a clue or description from a text record", young=4, old=4, data=3),
        o("bettor", "states its own confidence (logprobs) before humans answer", young=3, old=3, data=5, feasible=4),
    ],
    "input": [
        o("free_text", "one or two sentences", young=3, old=3, data=5, screens=3),
        o("short_word", "one word or a few", young=3, old=5, data=3, screens=5),
        o("map_tap", "tap a canton or place on the map", young=4, old=5, data=3, screens=4),
        o("ranking", "drag or tap items into order", young=3, old=4, data=3, screens=3),
        o("multiple_choice", "pick one of 3 to 6 options", young=3, old=5, data=2, screens=5),
        o("slider", "pick a percentage or a point on a scale", young=3, old=4, data=4, screens=4),
        o("photo_caption", "caption an open-licensed Swiss photo", young=4, old=5, data=4, screens=4, feasible=3),
        o("tap_the_error", "tap the word that is wrong", young=4, old=4, data=3, screens=4),
    ],
    "theme": [
        o("dialect_words", "regional words, sayings, how we really talk", young=4, old=5, data=4),
        o("food_customs", "food, festivals, traditions", young=3, old=5, data=4),
        o("places_geography", "towns, lakes, trains, mountains", young=3, old=5, data=3),
        o("everyday_situations", "bakery, tram, office, apero", young=4, old=4, data=4),
        o("humour_wordplay", "puns, irony, politesse, understatement", young=5, old=4, data=4, feasible=3),
        o("civic_life", "schools, votes, institutions (facts only, no advice)", young=2, old=4, data=3),
    ],
    "problem": [
        o("dialect", "Swiss German and regional varieties", data=5),
        o("cultural", "local knowledge a model hallucinates", data=4),
        o("translation", "meaning kept across languages", data=4),
        o("calibration", "does the model know when it does not know", data=5, feasible=4),
        o("regional_bias", "answers that flatten cantons into one Switzerland", data=5),
        o("tone", "register, politeness, what sounds native", data=4),
        o("image_grounding", "what people see and say about a place", data=4, feasible=3),
    ],
    "length": [
        o("quick", "about 45 seconds a round", young=4, old=3, data=2),
        o("standard", "about 90 seconds a round", young=3, old=4),
        o("slow", "about 3 minutes a round", young=2, old=4, data=4),
    ],
    "players": [
        o("small", "2 to 4 players", young=3, old=4),
        o("party", "5 to 12 players", young=4, old=4),
        o("crowd", "13 to 40 players, most only vote", young=4, old=3, data=2, screens=4),
    ],
}

# The five implemented games, in the same vocabulary. Used for distinctness.
EXISTING: dict[str, dict[str, str]] = {
    "impostor": dict(structure="everyone_writes", hiding="hidden_author", scoring="catch_the_bot", apertus="player", input="free_text", problem="dialect"),
    "bluff": dict(structure="everyone_writes", hiding="hidden_truth", scoring="fool_the_room", apertus="oracle", input="free_text", problem="cultural"),
    "wherefrom": dict(structure="local_expert", hiding="hidden_truth", scoring="accuracy_distance", apertus="oracle", input="map_tap", problem="regional_bias"),
    "cliche": dict(structure="everyone_writes", hiding="sealed_bets", scoring="match_the_crowd", apertus="oracle", input="short_word", problem="regional_bias"),
    "telephone": dict(structure="everyone_writes", hiding="hidden_truth", scoring="accuracy_distance", apertus="translator", input="free_text", problem="translation"),
}

WEIGHTS = dict(fun=26, data=22, screens=8, feasible=16, distinct=28)  # sums to 100

# --- constraints: named, so a rejection can be explained -------------------

Concept = dict[str, Opt]


def n(c: Concept, dim: str) -> str:
    return c[dim].name


CONSTRAINTS: list[tuple[str, callable]] = [
    ("catching the bot needs a hidden author and a bot in the answers",
     lambda c: n(c, "scoring") != "catch_the_bot" or (n(c, "hiding") == "hidden_author" and n(c, "apertus") in {"player", "saboteur"})),
    ("hidden authors need someone to hide behind: not open play, no single expert",
     lambda c: n(c, "hiding") != "hidden_author" or n(c, "structure") in {"everyone_writes", "two_teams", "asker_vs_room"}),
    ("a secret role needs several players and a role holder who can act",
     lambda c: n(c, "hiding") != "secret_role" or (n(c, "players") != "small" and n(c, "apertus") in {"player", "saboteur"})),
    ("calibrated bets need a confidence input and a calibration problem",
     lambda c: n(c, "scoring") != "calibrated_bets" or (n(c, "input") in {"slider", "multiple_choice"} and n(c, "problem") == "calibration")),
    ("calibration problem needs a model that states confidence",
     lambda c: n(c, "problem") != "calibration" or n(c, "apertus") in {"bettor", "oracle", "judge"}),
    ("a bettor Apertus only makes sense with a bet or a stump scoring",
     lambda c: n(c, "apertus") != "bettor" or n(c, "scoring") in {"calibrated_bets", "stump_the_model"}),
    ("map tap needs a place-shaped theme or problem",
     lambda c: n(c, "input") != "map_tap" or n(c, "theme") in {"places_geography", "dialect_words", "food_customs"} or n(c, "problem") in {"dialect", "regional_bias"}),
    ("ranking input needs a ranking-friendly scoring",
     lambda c: n(c, "input") != "ranking" or n(c, "scoring") in {"rank_agreement", "match_the_crowd"}),
    ("rank agreement needs the ranking input",
     lambda c: n(c, "scoring") != "rank_agreement" or n(c, "input") == "ranking"),
    ("photo captions go with image grounding and the other way round",
     lambda c: (n(c, "input") == "photo_caption") == (n(c, "problem") == "image_grounding")),
    ("a text-only model works on captions, so it describes, plays or judges them",
     lambda c: n(c, "problem") != "image_grounding" or n(c, "apertus") in {"player", "judge", "describer", "oracle"}),
    ("tap-the-error needs a text Apertus has damaged or invented",
     lambda c: n(c, "input") != "tap_the_error" or n(c, "apertus") in {"saboteur", "player"}),
    ("a saboteur needs a text to damage: tap the error or free text",
     lambda c: n(c, "apertus") != "saboteur" or n(c, "input") in {"tap_the_error", "free_text"}),
    ("translation problem needs a translating or describing Apertus, or a judge",
     lambda c: n(c, "problem") != "translation" or n(c, "apertus") in {"translator", "judge", "saboteur"}),
    ("a translator Apertus belongs to the translation or dialect problem",
     lambda c: n(c, "apertus") != "translator" or n(c, "problem") in {"translation", "dialect"}),
    ("stumping the model needs humans to compete against it: room vs Apertus or an asker",
     lambda c: n(c, "scoring") != "stump_the_model" or n(c, "structure") in {"room_vs_apertus", "asker_vs_room", "two_teams"}),
    ("room vs Apertus is cooperative, so no fooling each other",
     lambda c: n(c, "structure") != "room_vs_apertus" or n(c, "scoring") not in {"fool_the_room", "catch_the_bot"}),
    ("fooling the room needs a hidden truth or hidden author",
     lambda c: n(c, "scoring") != "fool_the_room" or n(c, "hiding") in {"hidden_truth", "hidden_author"}),
    ("sealed bets pair with agreement, accuracy, stump or calibration scoring",
     lambda c: n(c, "hiding") != "sealed_bets" or n(c, "scoring") in {"match_the_crowd", "accuracy_distance", "calibrated_bets", "stump_the_model"}),
    ("matching the crowd needs everyone answering the same prompt",
     lambda c: n(c, "scoring") != "match_the_crowd" or n(c, "structure") == "everyone_writes"),
    ("a local expert round needs a truth the expert holds: hidden truth, or sealed guesses",
     lambda c: n(c, "structure") != "local_expert" or n(c, "hiding") in {"hidden_truth", "sealed_bets"}),
    ("two teams and an asker need at least 4 and 3 players",
     lambda c: not (n(c, "structure") == "two_teams" and n(c, "players") == "small")),
    ("crowds mostly vote, so free text from everyone is too slow: use a quick choice, tap or slider",
     lambda c: n(c, "players") != "crowd" or n(c, "input") in {"multiple_choice", "map_tap", "slider", "ranking", "tap_the_error"}),
    ("free text and captions need at least a standard round",
     lambda c: n(c, "input") not in {"free_text", "photo_caption"} or n(c, "length") != "quick"),
    ("humour is too fragile for a quick round with a short word",
     lambda c: n(c, "theme") != "humour_wordplay" or n(c, "input") in {"free_text", "photo_caption", "tap_the_error", "multiple_choice"}),
    ("civic life stays factual: no fooling or bluffing about institutions",
     lambda c: n(c, "theme") != "civic_life" or n(c, "scoring") in {"calibrated_bets", "accuracy_distance", "stump_the_model", "match_the_crowd"}),
    ("dialect problem wants a dialect-flavoured theme",
     lambda c: n(c, "problem") != "dialect" or n(c, "theme") in {"dialect_words", "everyday_situations", "humour_wordplay", "food_customs"}),
    ("an Apertus judge needs human answers to judge: not a map tap or a choice",
     lambda c: n(c, "apertus") != "judge" or n(c, "input") in {"free_text", "short_word", "photo_caption"}),
    ("a describer writes text for humans to react to: choice, tap or ranking input, or captions",
     lambda c: n(c, "apertus") != "describer" or n(c, "input") in {"map_tap", "multiple_choice", "ranking", "photo_caption", "slider"}),
]


def violated(c: Concept) -> list[str]:
    return [why for why, ok in CONSTRAINTS if not ok(c)]


# --- rubric ---------------------------------------------------------------


@dataclass
class Scored:
    concept: Concept
    fun: float
    data: float
    screens: float
    feasible: float
    distinct: float
    closest: str
    total: float

    def key(self) -> tuple[str, ...]:
        return tuple(self.concept[d].name for d in DIMENSIONS)


def distance_to_existing(c: Concept) -> tuple[float, str]:
    dims = ["structure", "hiding", "scoring", "apertus", "input", "problem"]
    best = min(
        ((sum(n(c, d) != g[d] for d in dims), name) for name, g in EXISTING.items()),
        key=lambda t: t[0],
    )
    return best[0] / len(dims) * 5, best[1]


def score(c: Concept) -> Scored:
    opts = list(c.values())
    avg = lambda attr: sum(getattr(x, attr) for x in opts) / len(opts)
    fun = min(avg("young"), avg("old"))
    problem = n(c, "problem")
    pays = c["scoring"].pays
    # Pay bonus: the scoring rewards the behaviour this problem needs.
    data = min(5.0, avg("data") + (0.8 if problem in pays else -0.4))
    screens = avg("screens")
    feasible = min(x.feasible for x in opts)
    distinct, closest = distance_to_existing(c)
    parts = dict(fun=fun, data=data, screens=screens, feasible=feasible, distinct=distinct)
    total = sum(WEIGHTS[k] * v / 5 for k, v in parts.items())
    return Scored(c, fun, data, screens, feasible, distinct, closest, total)


# --- generation and selection ---------------------------------------------


def concepts(only: dict[str, str]):
    names = list(DIMENSIONS)
    pools = [[x for x in DIMENSIONS[d] if only.get(d, x.name) == x.name] for d in names]
    for combo in itertools.product(*pools):
        c = dict(zip(names, combo))
        if not violated(c):
            yield c


def pick_diverse(ranked: list[Scored], top: int) -> list[Scored]:
    """Greedy: walk down the ranking, but let no scoring, Apertus role, input, theme or problem fill the batch."""
    per_value = max(2, top // 3)
    chosen: list[Scored] = []
    seen: set[tuple[str, ...]] = set()
    for s in ranked:
        core = tuple(s.concept[d].name for d in ("structure", "hiding", "scoring", "apertus", "input", "problem"))
        if core in seen:
            continue  # same mechanics, only length or player count differ
        if all(sum(t.concept[d].name == s.concept[d].name for t in chosen) < per_value
               for d in ("scoring", "apertus", "input", "theme", "problem", "structure")):
            chosen.append(s)
            seen.add(core)
        if len(chosen) == top:
            break
    return chosen


def show(rank: int, s: Scored, rubric: bool):
    c = s.concept
    line = " | ".join(f"{d}={c[d].name}" for d in DIMENSIONS)
    print(f"{rank:>2}. {s.total:5.1f}  {line}")
    if rubric:
        print(
            f"        fun {s.fun:.1f}  data {s.data:.1f}  screens {s.screens:.1f}  "
            f"feasible {s.feasible:.0f}  distinct {s.distinct:.1f} (closest: {s.closest})"
        )
        pay = "pays" if n(c, "problem") in c["scoring"].pays else "does not pay"
        print(f"        scoring {n(c, 'scoring')} {pay} for {n(c, 'problem')}")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--top", type=int, default=12)
    ap.add_argument("--rubric", action="store_true", help="print the score breakdown")
    ap.add_argument("--only", action="append", default=[], metavar="DIM=OPTION", help="pin a dimension")
    ap.add_argument("--raw", action="store_true", help="skip the diversity filter")
    ap.add_argument("--shuffle-ties", type=int, default=0, metavar="SEED", help="break ties randomly")
    ap.add_argument("--list", action="store_true", help="print all options and exit")
    args = ap.parse_args()

    if args.list:
        for d, opts in DIMENSIONS.items():
            print(f"\n[{d}]")
            for x in opts:
                print(f"  {x.name:<18} young {x.young} old {x.old} data {x.data} screens {x.screens} feasible {x.feasible}  {x.desc}")
        return

    only = dict(p.split("=", 1) for p in args.only)
    total_raw = 1
    for d in DIMENSIONS:
        total_raw *= len(DIMENSIONS[d])
    scored = [score(c) for c in concepts(only)]
    rng = random.Random(args.shuffle_ties)
    scored.sort(key=lambda s: (-round(s.total, 1), rng.random() if args.shuffle_ties else s.key()))
    batch = scored[: args.top] if args.raw else pick_diverse(scored, args.top)
    print(f"{total_raw} raw combinations, {len(scored)} pass {len(CONSTRAINTS)} constraints. Top {len(batch)}:\n")
    for i, s in enumerate(batch, 1):
        show(i, s, args.rubric)


if __name__ == "__main__":
    main()
