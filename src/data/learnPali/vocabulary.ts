/**
 * The words of the course's passages: what each means here, what it is made of,
 * and which other words it can be taken for.
 *
 * A word's id is its dictionary form. Saved progress points to it, so never
 * rename one or give it to another word.
 */

/** n: noun, a: describing word, v: verb, s: small word. Wrong answers come from the same kind. */
export type WordKind = "n" | "a" | "v" | "s";
type Piece = [pali: string, meaning: string];

export type CourseWord = {
	id: string;
	kind: WordKind;
	meaning: string;
	/** What a long word is made of, in order. */
	pieces?: Piece[];
};

const w = (kind: WordKind, id: string, meaning: string, ...pieces: Piece[]): CourseWord => ({
	id,
	kind,
	meaning,
	...(pieces.length ? { pieces } : {}),
});

const RIGHT: Piece = ["sammā", "right"];
const SUFFERING: Piece = ["dukkha", "suffering"];
const CESSATION: Piece = ["nirodha", "cessation"];
const NOT: Piece = ["a", "not"];

export const WORDS: CourseWord[] = [
	// The first truth in brief
	w("a", "saṅkhitta", "in brief"),
	w("n", "pañcupādānakkhandhā", "the five aggregates subject to clinging", ["pañca", "five"], ["upādāna", "clinging"], ["khandha", "aggregate"]),
	w("n", "dukkha", "suffering"),
	// The first truth, in full, and the fourth truth’s opening
	w("n", "jāti", "birth"),
	w("n", "jarā", "aging"),
	w("n", "byādhi", "sickness"),
	w("a", "appiya", "not dear, disliked"),
	w("n", "sampayoga", "association, being together"),
	w("a", "piya", "dear, loved"),
	w("n", "vippayoga", "separation, being parted"),
	w("v", "icchati", "to wish for"),
	w("v", "labhati", "to get, to obtain"),
	w("n", "paṭipadā", "a way of practice"),
	w("a", "dukkhanirodhagāmī", "leading to the cessation of suffering", SUFFERING, CESSATION, ["gāmī", "leading to"]),
	// Craving and the arising of suffering
	w("s", "ima", "this, right here"),
	w("s", "kho", "indeed"),
	w("s", "pana", "now, and"),
	w("n", "bhikkhu", "a monk"),
	w("n", "dukkhasamudaya", "the arising of suffering", SUFFERING, ["samudaya", "arising"]),
	w("n", "ariyasacca", "noble truth", ["ariya", "noble"], ["sacca", "truth"]),
	w("s", "ya", "which, who"),
	w("n", "taṇhā", "craving"),
	w("a", "ponobbhavika", "leading to rebirth", ["pono", "again"], ["bhavika", "of existence"]),
	w("a", "nandirāgasahagata", "accompanied by delight and passion", ["nandi", "delight"], ["rāga", "passion"], ["sahagata", "accompanied by"]),
	w("a", "tatratatrābhinandī", "seeking delight here and there", ["tatratatra", "here and there"], ["abhinandī", "seeking delight"]),
	w("s", "seyyathidaṁ", "namely"),
	w("n", "kāmataṇhā", "craving for sensual pleasures", ["kāma", "sensual pleasure"], ["taṇhā", "craving"]),
	w("n", "bhavataṇhā", "craving for existence", ["bhava", "existence"], ["taṇhā", "craving"]),
	w("n", "vibhavataṇhā", "craving for non-existence", ["vibhava", "non-existence"], ["taṇhā", "craving"]),
	// The ending of craving
	w("n", "dukkhanirodha", "the cessation of suffering", SUFFERING, CESSATION),
	w("s", "ta", "that; he, she, it"),
	w("s", "eva", "just, only"),
	w("n", "asesavirāganirodha", "remainderless fading and cessation", ["asesa", "without remainder"], ["virāga", "fading away"], CESSATION),
	w("n", "cāga", "giving up"),
	w("n", "paṭinissagga", "relinquishing"),
	w("n", "mutti", "freedom"),
	w("n", "anālaya", "absence of reliance", ["an", "not"], ["ālaya", "reliance"]),
	// The noble eightfold path
	w("a", "ariya", "noble"),
	w("a", "aṭṭhaṅgika", "eightfold", ["aṭṭha", "eight"], ["aṅgika", "with factors"]),
	w("n", "magga", "path"),
	w("n", "sammādiṭṭhi", "right view", RIGHT, ["diṭṭhi", "view"]),
	w("n", "sammāsaṅkappa", "right intention", RIGHT, ["saṅkappa", "intention"]),
	w("n", "sammāvācā", "right speech", RIGHT, ["vācā", "speech"]),
	w("n", "sammākammanta", "right action", RIGHT, ["kammanta", "action"]),
	w("n", "sammāājīva", "right livelihood", RIGHT, ["ājīva", "livelihood"]),
	w("n", "sammāvāyāma", "right effort", RIGHT, ["vāyāma", "effort"]),
	w("n", "sammāsati", "right mindfulness", RIGHT, ["sati", "mindfulness"]),
	w("n", "sammāsamādhi", "right collectedness", RIGHT, ["samādhi", "collectedness"]),
	// The five aggregates are not-self
	w("n", "rūpa", "form"),
	w("n", "anattā", "not-self", ["an", "not"], ["attā", "self"]),
	w("n", "vedanā", "feeling"),
	w("n", "saññā", "perception"),
	w("n", "saṅkhāra", "intentional construct; conditioned thing"),
	w("n", "viññāṇa", "consciousness"),
	// The deathless has been attained
	w("v", "odahati", "to lend (an ear)"),
	w("n", "sota", "ear"),
	w("n", "amata", "the deathless", NOT, ["mata", "dead"]),
	w("a", "adhigata", "attained"),
	w("s", "ahaṁ", "I"),
	w("v", "anusāsati", "to instruct"),
	w("n", "dhamma", "the teaching; a thing; subject to"),
	w("v", "deseti", "to teach"),
	// The noble search
	w("n", "attā", "self, oneself"),
	w("a", "jātidhamma", "subject to birth", ["jāti", "birth"], ["dhamma", "subject to"]),
	w("a", "samāna", "being (so)"),
	w("n", "ādīnava", "drawback"),
	w("a", "viditvā", "having understood"),
	w("a", "ajāta", "unborn", NOT, ["jāta", "born"]),
	w("a", "anuttara", "unsurpassed", ["an", "not"], ["uttara", "higher"]),
	w("n", "yogakkhema", "security from bondage", ["yoga", "bondage"], ["khema", "security"]),
	w("n", "nibbāna", "the quenching, the goal of the path"),
	w("v", "pariyesati", "to seek"),
	// Not mine, not I, not my self
	w("s", "na", "not"),
	w("s", "eta", "this, that"),
	w("v", "atthi", "to be, to exist"),
	// The second dart
	w("s", "eka", "one"),
	w("v", "vedayati", "to feel"),
	w("a", "kāyika", "bodily"),
	w("a", "cetasika", "mental"),
	// Desire is the root
	w("n", "chanda", "desire"),
	w("s", "hi", "for, because"),
	w("n", "mūla", "root"),
	// What Koṇḍañña saw
	w("s", "kiñci", "anything, whatever"),
	w("a", "samudayadhamma", "subject to arising", ["samudaya", "arising"], ["dhamma", "subject to"]),
	w("a", "sabba", "all"),
	w("a", "nirodhadhamma", "subject to cessation", CESSATION, ["dhamma", "subject to"]),
	// From craving comes sorrow
	w("v", "jāyati", "to arise, to be born"),
	w("n", "soka", "sorrow"),
	w("n", "bhaya", "fear"),
	w("a", "vippamutta", "free from"),
	w("s", "natthi", "there is not"),
	w("s", "kuto", "from where?"),
	// Nibbāna you can see
	w("a", "sandiṭṭhika", "directly visible"),
	w("v", "hoti", "to be, to become"),
	w("a", "akālika", "immediate, not a matter of time", NOT, ["kālika", "taking time"]),
	w("a", "ehipassika", "inviting verification", ["ehi", "come"], ["passika", "to be seen"]),
	w("a", "opaneyyika", "leading onward"),
	w("s", "paccattaṁ", "for oneself, personally"),
	w("a", "veditabba", "to be known"),
	w("n", "viññū", "a wise person"),
	// Putting down the burden
	w("n", "bhāra", "burden"),
	w("s", "have", "truly"),
	w("n", "pañcakkhandhā", "the five aggregates", ["pañca", "five"], ["khandha", "aggregate"]),
	w("n", "bhārahāra", "the one who carries the burden", ["bhāra", "burden"], ["hāra", "carrier"]),
	w("s", "ca", "and"),
	w("n", "puggala", "person"),
	w("n", "bhārādāna", "taking up the burden", ["bhāra", "burden"], ["ādāna", "taking up"]),
	w("n", "loka", "world"),
	w("n", "bhāranikkhepana", "laying down the burden", ["bhāra", "burden"], ["nikkhepana", "laying down"]),
	w("n", "sukha", "happiness"),
	// The foremost path
	w("a", "seṭṭha", "foremost"),
	w("n", "sacca", "truth"),
	w("s", "catu", "four"),
	w("n", "pada", "foot; path; a saying"),
	w("n", "virāga", "the fading of desire"),
	w("n", "dvipada", "a two-footed being", ["dvi", "two"], ["pada", "foot"]),
	w("n", "cakkhumā", "one who sees clearly"),
	// The safe refuge
	w("n", "buddha", "the Awakened One"),
	w("n", "saṅgha", "the community"),
	w("n", "saraṇa", "refuge"),
	w("a", "gata", "gone"),
	w("n", "sammappaññā", "right wisdom", RIGHT, ["paññā", "wisdom"]),
	w("v", "passati", "to see"),
	w("n", "dukkhasamuppāda", "the arising of suffering", SUFFERING, ["samuppāda", "arising"]),
	w("n", "atikkama", "going beyond"),
	w("a", "dukkhūpasamagāmī", "leading to the stilling of suffering", SUFFERING, ["upasama", "stilling"], ["gāmī", "leading to"]),
	// Good friends
	w("a", "sakala", "whole, entire"),
	w("n", "brahmacariya", "the spiritual life"),
	w("s", "yadidaṁ", "that is"),
	w("n", "kalyāṇamittatā", "good friendship", ["kalyāṇa", "good"], ["mittatā", "friendship"]),
	w("n", "kalyāṇasahāyatā", "good companionship", ["kalyāṇa", "good"], ["sahāyatā", "companionship"]),
	w("n", "kalyāṇasampavaṅkatā", "good association", ["kalyāṇa", "good"], ["sampavaṅkatā", "association"]),
	// What you often think about
	w("a", "bahula", "frequent, often"),
	w("v", "anuvitakketi", "to think about"),
	w("v", "anuvicāreti", "to ponder"),
	w("s", "tathā", "in that way"),
	w("n", "nati", "inclination"),
	w("n", "ceto", "mind"),
	// Feeding the fire
	w("a", "upādāniya", "that can be clung to"),
	w("a", "ādīnavānupassī", "seeing the drawback", ["ādīnava", "drawback"], ["anupassī", "seeing"]),
	w("v", "viharati", "to dwell"),
	w("v", "nirujjhati", "to cease"),
	w("n", "taṇhānirodha", "the cessation of craving", ["taṇhā", "craving"], CESSATION),
	w("n", "upādānanirodha", "the cessation of clinging", ["upādāna", "clinging"], CESSATION),
	// Māra’s snare
	w("s", "yoniso", "radically, from the source"),
	w("n", "manasikāra", "attention"),
	w("n", "sammappadhāna", "right striving", RIGHT, ["padhāna", "striving"]),
	w("n", "vimutti", "liberation"),
	w("a", "anuppatta", "reached"),
	w("a", "sacchikata", "realised for oneself"),
	w("s", "tvaṁ", "you"),
	w("s", "pi", "also, too"),
	w("v", "anupāpuṇāti", "to reach"),
	w("v", "sacchikaroti", "to realise for oneself"),
	w("a", "baddha", "bound"),
	w("n", "mārapāsa", "Māra’s snare", ["māra", "Māra"], ["pāsa", "snare"]),
	w("a", "dibba", "celestial"),
	w("a", "mānusa", "human"),
	w("n", "mārabandhana", "Māra’s bonds", ["māra", "Māra"], ["bandhana", "bond"]),
	w("n", "samaṇa", "an ascetic"),
	w("v", "muccati", "to escape, to be freed"),
	w("a", "mutta", "freed"),
	w("a", "nihata", "struck down"),
	w("n", "antaka", "the End-maker, Death"),
	// Impermanence, suffering, not-self
	w("a", "anicca", "impermanent", NOT, ["nicca", "permanent"]),
	w("s", "iti", "the end of a quotation"),
	w("s", "yadā", "when"),
	w("n", "paññā", "wisdom"),
	w("s", "atha", "then"),
	w("v", "nibbindati", "to become disenchanted"),
	w("n", "visuddhi", "purification"),
	// Mindfulness of breathing, recollection of peace
	w("s", "katama", "which one?"),
	w("n", "ekadhamma", "one thing, one quality", ["eka", "one"], ["dhamma", "quality"]),
	w("n", "ānāpānassati", "mindfulness of breathing in and out", ["ānāpāna", "breathing in and out"], ["sati", "mindfulness"]),
	w("n", "upasamānussati", "recollection of peace", ["upasama", "peace"], ["anussati", "recollection"]),
	// One who develops loving-kindness
	w("n", "mettā", "loving-kindness"),
	w("v", "bhāvayati", "to develop"),
	w("a", "appamāṇa", "boundless", NOT, ["pamāṇa", "measure"]),
	w("a", "paṭissata", "mindful"),
	w("a", "tanu", "thin, weak"),
	w("n", "saṁyojana", "fetter"),
	w("n", "upadhikkhaya", "the wearing away of attachment", ["upadhi", "attachment"], ["khaya", "wearing away"]),
	// A mother’s protection
	w("n", "mātā", "mother"),
	w("s", "yathā", "just as"),
	w("a", "niya", "one’s own"),
	w("n", "putta", "child, son"),
	w("n", "āyu", "life"),
	w("n", "ekaputta", "an only child", ["eka", "one"], ["putta", "child"]),
	w("v", "anurakkhati", "to protect, to preserve"),
	w("s", "evaṁ", "so, thus"),
	w("n", "sabbabhūta", "all beings", ["sabba", "all"], ["bhūta", "being"]),
	w("n", "mānasa", "heart, mind"),
	w("a", "aparimāṇa", "measureless", NOT, ["parimāṇa", "measure"]),
	// Diligence and the deathless
	w("n", "appamāda", "diligence", NOT, ["pamāda", "negligence"]),
	w("n", "amatapada", "the path to the deathless", ["amata", "the deathless"], ["pada", "path"]),
	w("n", "pamāda", "negligence"),
	w("n", "maccu", "death"),
	w("a", "appamatta", "diligent", NOT, ["pamatta", "negligent"]),
	w("v", "mīyati", "to die"),
	w("a", "pamatta", "negligent"),
	w("a", "mata", "dead"),
	// The steadfast attain Nibbāna
	w("n", "jhāyī", "one who meditates"),
	w("a", "sātatika", "practising continuously"),
	w("s", "niccaṁ", "constantly"),
	w("a", "daḷhaparakkama", "firm in effort", ["daḷha", "firm"], ["parakkama", "effort"]),
	w("v", "phusati", "to touch, to attain"),
	w("a", "dhīra", "steadfast, wise"),
	// It is right to doubt
	w("s", "alaṁ", "fitting; enough"),
	w("v", "kaṅkhati", "to be perplexed"),
	w("v", "vicikicchati", "to doubt"),
	w("a", "kaṅkhanīya", "perplexing"),
	w("n", "ṭhāna", "a matter, a place"),
	w("n", "vicikicchā", "doubt"),
	w("a", "uppanna", "arisen"),
	// What not to go by
	w("s", "mā", "do not"),
	w("n", "anussava", "oral tradition"),
	w("n", "paramparā", "lineage of teaching"),
	w("n", "itikirā", "hearsay"),
	w("n", "piṭakasampadāna", "a collection of scriptures", ["piṭaka", "basket"], ["sampadāna", "handing down"]),
	w("n", "takkahetu", "logical reasoning, as a ground", ["takka", "logic"], ["hetu", "cause"]),
	w("n", "nayahetu", "inference, as a ground", ["naya", "inference"], ["hetu", "cause"]),
	w("n", "ākāraparivitakka", "reflection on reasons", ["ākāra", "reason"], ["parivitakka", "reflection"]),
	w("n", "diṭṭhinijjhānakkhanti", "accepting a view after pondering it", ["diṭṭhi", "view"], ["nijjhāna", "pondering"], ["khanti", "acceptance"]),
	w("n", "bhabbarūpatā", "seeming competence"),
	w("a", "garu", "to be respected; a teacher"),
	// For good, or for harm?
	w("s", "kiṁ", "what?"),
	w("v", "maññati", "to think"),
	w("n", "lobha", "greed"),
	w("n", "purisa", "a man, a person"),
	w("s", "ajjhattaṁ", "within"),
	w("v", "uppajjati", "to arise"),
	w("n", "hita", "benefit"),
	w("n", "ahita", "harm", NOT, ["hita", "benefit"]),
	w("s", "vā", "or"),
	// When you know for yourselves
	w("v", "jānāti", "to know"),
	w("a", "kusala", "wholesome"),
	w("a", "anavajja", "blameless"),
	w("a", "viññuppasattha", "praised by the wise", ["viññū", "a wise person"], ["pasattha", "praised"]),
	w("a", "samatta", "carried through"),
	w("a", "samādinna", "undertaken"),
	w("v", "saṁvattati", "to lead to"),
	w("v", "upasampajjati", "to enter upon"),
	// A heart without borders
	w("a", "mettāsahagata", "imbued with loving-kindness", ["mettā", "loving-kindness"], ["sahagata", "accompanied by"]),
	w("n", "disā", "direction"),
	w("v", "pharati", "to pervade"),
	w("a", "karuṇāsahagata", "imbued with compassion", ["karuṇā", "compassion"], ["sahagata", "accompanied by"]),
	w("a", "muditāsahagata", "imbued with appreciative joy", ["muditā", "appreciative joy"], ["sahagata", "accompanied by"]),
	w("a", "upekkhāsahagata", "imbued with equanimity", ["upekkhā", "equanimity"], ["sahagata", "accompanied by"]),
	// Two assurances
	w("s", "sace", "if"),
	w("a", "para", "other"),
	w("a", "sukatadukkaṭa", "well done and badly done", ["sukata", "well done"], ["dukkaṭa", "badly done"]),
	w("n", "kamma", "deed"),
	w("n", "phala", "fruit"),
	w("n", "vipāka", "result, ripening"),
	w("n", "kāya", "body"),
	w("n", "bheda", "breaking up"),
	w("s", "paraṁ", "after, beyond"),
	w("n", "maraṇa", "death"),
	w("n", "sugati", "a good destination"),
	w("n", "sagga", "heaven"),
	w("v", "upapajjati", "to arise in, to be reborn"),
	w("a", "paṭhama", "first"),
	w("n", "assāsa", "solace, a breath of relief"),
	w("a", "diṭṭha", "seen"),
	w("a", "avera", "without hatred"),
	w("a", "abyāpajjha", "free of affliction"),
	w("a", "anīgha", "untroubled"),
	w("a", "sukhī", "happy"),
	w("v", "pariharati", "to maintain, to look after"),
	w("a", "dutiya", "second"),
	// Preserving the truth
	w("n", "saddhā", "faith, confidence"),
	w("v", "vadati", "to say, to speak"),
	w("s", "tu", "but"),
	w("s", "tāva", "so far, yet"),
	w("n", "ekaṁsa", "certainty, what is definite"),
	w("n", "niṭṭhā", "conclusion, end"),
	w("v", "gacchati", "to go"),
	w("a", "mogha", "empty, wrong"),
	w("a", "añña", "other, anything else"),
	// What greed can’t see
	w("a", "luddha", "greedy"),
	w("n", "attha", "what is good, benefit; meaning"),
	w("n", "andhatama", "blinding darkness", ["andha", "blind"], ["tama", "darkness"]),
	w("s", "tadā", "at that time"),
	w("v", "sahati", "to overcome"),
	w("n", "nara", "a person, a man"),
	// Is there greed in me now?
	w("a", "santa", "present, being there"),
	w("a", "asanta", "not present", NOT, ["santa", "present"]),
	// It takes time to know someone
	w("n", "saṁvāsa", "dwelling together", ["saṁ", "together"], ["vāsa", "dwelling"]),
	w("n", "sīla", "virtue"),
	w("a", "dīgha", "long"),
	w("n", "addhā", "a stretch of time"),
	w("a", "ittara", "short, brief"),
	// Two causes of right view
	w("s", "dvi", "two"),
	w("n", "paccaya", "cause, condition"),
	w("n", "uppāda", "arising"),
	w("n", "ghosa", "voice, utterance"),
	// All is ablaze
	w("a", "āditta", "set on fire, blazing"),
	w("n", "cakkhu", "eye"),
	w("n", "cakkhuviññāṇa", "eye-consciousness", ["cakkhu", "eye"], ["viññāṇa", "consciousness"]),
	w("n", "cakkhusamphassa", "eye-contact", ["cakkhu", "eye"], ["samphassa", "contact"]),
	w("a", "cakkhusamphassapaccaya", "with eye-contact as condition", ["cakkhu", "eye"], ["samphassa", "contact"], ["paccaya", "condition"]),
	w("n", "vedayita", "what is felt"),
	w("a", "adukkhamasukha", "neither painful nor pleasant"),
	w("n", "rāgaggi", "the fire of passion", ["rāga", "passion"], ["aggi", "fire"]),
	w("n", "dosaggi", "the fire of aversion", ["dosa", "aversion"], ["aggi", "fire"]),
	w("n", "mohaggi", "the fire of delusion", ["moha", "delusion"], ["aggi", "fire"]),
	// Turning away, set free
	w("v", "virajjati", "to become dispassionate"),
	w("v", "vimuccati", "to be released"),
	w("a", "vimutta", "released"),
	w("n", "ñāṇa", "knowledge"),
	// Not clean by water
	w("n", "udaka", "water"),
	w("a", "sucī", "pure"),
	w("a", "bahu", "many"),
	w("s", "ettha", "here, in this"),
	w("v", "nhāyati", "to bathe"),
	w("n", "jana", "people"),
	w("n", "brāhmaṇa", "a brahmin; a sage"),
	// Where they spring from
	w("n", "rāga", "passion"),
	w("n", "dosa", "aversion, hatred"),
	w("a", "itonidāna", "having its source here", ["ito", "from here"], ["nidāna", "source"]),
	w("n", "arati", "discontent", NOT, ["rati", "delight"]),
	w("n", "rati", "delight"),
	w("n", "lomahaṁsa", "hair standing on end", ["loma", "body hair"], ["haṁsa", "bristling"]),
	w("a", "itoja", "born from here", ["ito", "from here"], ["ja", "born"]),
	// When things become clear
	w("v", "pātubhavati", "to become clear, to appear"),
	w("a", "ātāpī", "ardent"),
	w("v", "jhāyati", "to meditate"),
	w("n", "kaṅkhā", "doubt, uncertainty"),
	w("v", "vapayati", "to vanish"),
	w("s", "yato", "since, from which"),
	w("v", "pajānāti", "to understand, to discern"),
	w("a", "sahetudhamma", "a thing with its cause", ["sa", "with"], ["hetu", "cause"], ["dhamma", "a thing"]),
	// What he himself reveres
	w("s", "yannūna", "what if"),
	w("a", "abhisambuddha", "fully awakened to"),
	w("v", "sakkaroti", "to honour"),
	w("v", "garuṁkaroti", "to respect"),
	w("s", "upanissāya", "relying on"),
	// In the seen, only the seen
	w("a", "diṭṭhamatta", "merely the seen", ["diṭṭha", "seen"], ["matta", "merely"]),
	w("a", "suta", "heard"),
	w("a", "sutamatta", "merely the heard", ["suta", "heard"], ["matta", "merely"]),
	w("a", "muta", "sensed"),
	w("a", "mutamatta", "merely the sensed", ["muta", "sensed"], ["matta", "merely"]),
	w("a", "viññāta", "cognized"),
	w("a", "viññātamatta", "merely the cognized", ["viññāta", "cognized"], ["matta", "merely"]),
	// The empty world
	w("s", "yasmā", "because"),
	w("a", "suñña", "empty"),
	w("a", "attaniya", "belonging to a self"),
	w("s", "tasmā", "therefore"),
	w("v", "vuccati", "to be said, to be called"),
	// Six animals and a post
	w("a", "daḷha", "strong, firm"),
	w("n", "khīla", "a post"),
	w("n", "thambha", "a pillar"),
	w("a", "kāyagatā", "directed to the body", ["kāya", "body"], ["gata", "gone"]),
	w("n", "sati", "mindfulness"),
	w("n", "adhivacana", "a name for something"),
	// Gayā, a second time
	w("n", "domanassa", "displeasure, pain of the mind"),
	w("n", "upāyāsa", "despair"),
	w("n", "parideva", "lamentation"),
	w("a", "sutavā", "learned, having heard much"),
	w("n", "ariyasāvaka", "a disciple of the Noble Ones", ["ariya", "noble"], ["sāvaka", "disciple"]),
	w("a", "khīṇa", "exhausted, used up"),
	w("a", "vusita", "lived, fulfilled"),
	w("a", "kata", "done"),
	w("a", "karaṇīya", "to be done"),
	w("a", "apara", "further"),
	w("n", "itthatta", "being in this state again"),
	w("s", "ito", "from here"),
	w("v", "samuṭṭhāti", "to arise, to originate"),
	w("n", "manovitakka", "a thought of the mind", ["mano", "mind"], ["vitakka", "thought"]),
	w("n", "kumāraka", "a boy"),
	w("n", "dhaṅka", "a crow"),
	w("s", "iva", "like, as"),
	w("v", "ossajati", "to let go, to throw"),
	w("a", "snehaja", "born of fondness", ["sneha", "fondness"], ["ja", "born"]),
	w("a", "attasambhūta", "arisen from oneself", ["atta", "oneself"], ["sambhūta", "arisen"]),
	w("n", "nigrodha", "a banyan tree"),
	w("a", "khandhaja", "born from the trunk", ["khandha", "trunk"], ["ja", "born"]),
	w("a", "puthu", "widespread, many"),
	w("a", "visatta", "entangled"),
	w("n", "kāma", "sensual pleasure"),
	w("n", "māluvā", "a creeper that strangles trees"),
	w("a", "vitata", "spread out"),
	w("n", "vana", "a forest"),
	w("s", "yatonidānaṁ", "from what source"),
	w("v", "vinodeti", "to dispel"),
	w("v", "suṇāti", "to listen, to hear"),
	w("n", "yakkha", "a spirit"),
	w("a", "duttara", "hard to cross"),
	w("n", "ogha", "a flood"),
	w("v", "tarati", "to cross"),
	w("a", "atiṇṇapubba", "never crossed before"),
	w("n", "apunabbhava", "no more renewed existence", ["a", "not"], ["puna", "again"], ["bhava", "existence"]),
	w("s", "tato", "then, from that"),
	w("s", "tattha", "there, in that"),
	w("s", "idha", "here"),
	w("s", "huraṁ", "there, beyond"),
	w("s", "ubhayamantarena", "between the two"),
	w("n", "anta", "an end"),
	w("n", "ahi", "a snake"),
	w("v", "āviñchati", "to pull"),
	w("n", "vammika", "an anthill"),
	w("v", "pavisati", "to enter"),
	w("n", "susumāra", "a crocodile"),
	w("n", "pakkhī", "a bird"),
	w("n", "ākāsa", "the sky"),
	w("v", "ḍeti", "to fly"),
	w("n", "kukkura", "a dog"),
	w("n", "gāma", "a village"),
	w("n", "siṅgāla", "a jackal"),
	w("n", "sīvathikā", "a charnel ground"),
	w("n", "makkaṭa", "a monkey"),
	w("a", "piyarūpa", "agreeable", ["piya", "dear"], ["rūpa", "nature"]),
	w("v", "adhimuccati", "to be drawn to"),
	w("a", "appiyarūpa", "disagreeable", ["a", "not"], ["piya", "dear"], ["rūpa", "nature"]),
	w("v", "byāpajjati", "to be repelled, to feel ill will"),
	w("a", "upaṭṭhitakāyassati", "with mindfulness of the body set up", ["upaṭṭhita", "set up"], ["kāya", "body"], ["sati", "mindfulness"]),
	w("a", "appamāṇacetasa", "with a boundless mind", ["appamāṇa", "boundless"], ["ceto", "mind"]),
	w("a", "agārava", "without respect", ["a", "not"], ["gārava", "respect"]),
	w("a", "appatissa", "without reverence"),
	// Kesamutta, a second time
	w("a", "akusala", "unwholesome", ["a", "not"], ["kusala", "wholesome"]),
	w("a", "sāvajja", "objectionable, with fault", ["sa", "with"], ["avajja", "fault"]),
	w("a", "viññugarahita", "criticized by the wise", ["viññū", "the wise"], ["garahita", "criticized"]),
	w("v", "pajahati", "to abandon"),
	w("n", "purisapuggala", "an individual person", ["purisa", "person"], ["puggala", "individual"]),
	w("a", "abhibhūta", "overcome"),
	w("a", "pariyādinnacitta", "with the mind consumed", ["pariyādinna", "consumed"], ["citta", "mind"]),
	w("n", "pāṇa", "a living being"),
	w("v", "hanati", "to kill"),
	w("a", "adinna", "not given", ["a", "not"], ["dinna", "given"]),
	w("v", "ādiyati", "to take"),
	w("n", "paradāra", "another’s wife", ["para", "another"], ["dāra", "wife"]),
	w("s", "musā", "falsely"),
	w("v", "bhaṇati", "to speak"),
	w("n", "tathatta", "the same state, likewise"),
	w("v", "samādapeti", "to encourage, to get someone to do"),
	w("s", "dīgharattaṁ", "for a long time", ["dīgha", "long"], ["ratta", "night, time"]),
	w("s", "uddhaṁ", "above"),
	w("s", "adho", "below"),
	w("s", "tiriyaṁ", "across"),
	w("s", "sabbadhi", "everywhere"),
	w("n", "sabbattatā", "encompassing all, as oneself", ["sabba", "all"], ["attatā", "selfhood"]),
	w("a", "sabbāvanta", "entire"),
	w("a", "vipula", "expansive"),
	w("a", "mahaggata", "exalted, grown great", ["maha", "great"], ["gata", "gone"]),
	w("v", "karoti", "to do"),
	w("n", "pāpa", "evil"),
	w("s", "koci", "anyone"),
	w("v", "ceteti", "to intend"),
	w("n", "pāpakamma", "an evil deed", ["pāpa", "evil"], ["kamma", "deed"]),
	w("a", "tatiya", "third"),
	w("a", "ubhaya", "both"),
	w("a", "visuddha", "purified"),
	w("v", "samanupassati", "to see, to regard"),
	w("a", "catuttha", "fourth"),
	w("a", "lobhaneyya", "alluring, calling up greed"),
	w("v", "lubbhati", "to be greedy"),
	w("v", "pahīyati", "to be abandoned, to fall away"),
	w("n", "udabindu", "a drop of water", ["uda", "water"], ["bindu", "drop"]),
	w("n", "pokkhara", "a lotus leaf"),
	w("n", "saṁvohāra", "dealings, interacting"),
	w("n", "soceyya", "integrity, purity"),
	w("n", "āpadā", "adversity"),
	w("n", "thāma", "strength, resilience"),
	w("n", "sākacchā", "conversation, discussion"),
];

/**
 * Which words each form in the passages stands for. Two joined by “+” have run
 * together. A form that is already a word’s id is left out. An empty one is a
 * name, which is not asked.
 */
const FORM_LIST = `
jātipi=jāti+pi jarāpi=jarā+pi byādhipi=byādhi+pi maraṇampi=maraṇa+pi appiyehi=appiya sampayogo=sampayoga dukkho=dukkha
piyehi=piya vippayogo=vippayoga yampicchaṁ=ya+pi+icchati dukkhanirodhagāminī=dukkhanirodhagāmī
saṅkhittena=saṅkhitta dukkhā=dukkha dukkhaṁ=dukkha dukkhe=dukkha dukkhassa=dukkha dukhaṁ=dukkha dukkhāti=dukkha+iti
idaṁ=ima bhikkhave=bhikkhu dukkhasamudayaṁ=dukkhasamudaya ariyasaccaṁ=ariyasacca ariyasaccāni=ariyasacca
yāyaṁ=ya+ima yo=ya yaṁ=ya ye=ya ponobbhavikā=ponobbhavika nandirāgasahagatā=nandirāgasahagata tatratatrābhinandinī=tatratatrābhinandī
dukkhanirodhaṁ=dukkhanirodha tassāyeva=ta+eva taṇhāya=taṇhā so=ta taṁ=ta te=ta asesavirāganirodho=asesavirāganirodha
cāgo=cāga paṭinissaggo=paṭinissagga anālayo=anālaya
ayameva=ima+eva ariyo=ariya ariyaṁ=ariya aṭṭhaṅgiko=aṭṭhaṅgika caṭṭhaṅgikaṁ=ca+aṭṭhaṅgika maggo=magga maggaṁ=magga
sammāsaṅkappo=sammāsaṅkappa sammākammanto=sammākammanta sammāājīvo=sammāājīva sammāvāyāmo=sammāvāyāma
rūpaṁ=rūpa vedanaṁ=vedanā saṅkhārā=saṅkhāra viññāṇaṁ=viññāṇa anattāti=anattā+iti
odahatha=odahati sotaṁ=sota amatamadhigataṁ=amata+adhigata ahamanusāsāmi=ahaṁ+anusāsati desemi=deseti
dhammaṁ=dhamma dhammā=dhamma dhammānaṁ=dhamma dhammesu=dhamma dhammañca=dhamma+ca
attanā=attā jātidhammo=jātidhamma jātidhamme=jātidhamma samāno=samāna ādīnavaṁ=ādīnava ajātaṁ=ajāta
anuttaraṁ=anuttara anuttarā=anuttara yogakkhemaṁ=yogakkhema nibbānaṁ=nibbāna
netaṁ=na+eta mama=ahaṁ nesohamasmi=na+eta+ahaṁ+atthi meso=ahaṁ+eta esa=eta mayhaṁ=ahaṁ me=ahaṁ
ekaṁ=eka kāyikaṁ=kāyika cetasikaṁ=cetasika chando=chanda mūlaṁ=mūla
samudayadhammaṁ=samudayadhamma sabbaṁ=sabba sabbe=sabba nirodhadhamman=nirodhadhamma
jāyatī=jāyati soko=soka bhayaṁ=bhaya vippamuttassa=vippamutta
sandiṭṭhikaṁ=sandiṭṭhika honti=hoti akālikaṁ=akālika ehipassikaṁ=ehipassika opaneyyikaṁ=opaneyyika veditabbaṁ=veditabba viññūhī=viññū
bhārā=bhāra bhārahāro=bhārahāra puggalo=puggala bhārādānaṁ=bhārādāna loke=loka bhāranikkhepanaṁ=bhāranikkhepana sukhaṁ=sukha
maggānaṭṭhaṅgiko=magga+aṭṭhaṅgika seṭṭho=seṭṭha saccānaṁ=sacca caturo=catu cattāri=catu padā=pada padaṁ=pada virāgo=virāga dvipadānañca=dvipada+ca
buddhañca=buddha+ca saṅghañca=saṅgha+ca saraṇaṁ=saraṇa gato=gata sammappaññāya=sammappaññā passato=passati
dukkhasamuppādaṁ=dukkhasamuppāda atikkamaṁ=atikkama dukkhūpasamagāminaṁ=dukkhūpasamagāmī
sakalamevidaṁ=sakala+eva+ima ānanda= brahmacariyaṁ=brahmacariya
yaññadeva=ya+eva bahulamanuvitakketi=bahula+anuvitakketi cetaso=ceto
upādāniyesu=upādāniya ādīnavānupassino=ādīnavānupassī viharato=viharati taṇhānirodhā=taṇhānirodha upādānanirodho=upādānanirodha
manasikārā=manasikāra sammappadhānā=sammappadhāna vimuttiṁ=vimutti anuppattā=anuppatta sacchikatā=sacchikata tumhepi=tvaṁ+pi
anupāpuṇātha=anupāpuṇāti sacchikarothā=sacchikaroti baddhosi=baddha+atthi mārapāsena=mārapāsa dibbā=dibba mānusā=mānusa
mārabandhanabaddhosi=mārabandhana+baddha+atthi mokkhasī=muccati muttāhaṁ=mutta+ahaṁ mārabandhanamuttomhi=mārabandhana+mutta+atthi
nihato=nihata tvamasi=tvaṁ+atthi antakā=antaka
aniccāti=anicca+iti paññāya=paññā visuddhiyā=visuddhi katamo=katama ekadhammo=ekadhamma
mettaṁ=mettā bhāvaye=bhāvayati appamāṇaṁ=appamāṇa paṭissato=paṭissata tanū=tanu saṁyojanā=saṁyojana upadhikkhayaṁ=upadhikkhaya
niyaṁ=niya puttam=putta āyusā=āyu ekaputtamanurakkhe=ekaputta+anurakkhati evampi=evaṁ+pi sabbabhūtesu=sabbabhūta mānasaṁ=mānasa aparimāṇaṁ=aparimāṇa
appamādo=appamāda amatapadaṁ=amatapada pamādo=pamāda maccuno=maccu appamattā=appamatta mīyanti=mīyati pamattā=pamatta matā=mata
jhāyino=jhāyī sātatikā=sātatika daḷhaparakkamā=daḷhaparakkama phusanti=phusati dhīrā=dhīra
alañhi=alaṁ+hi vo=tvaṁ tumhe=tvaṁ kālāmā= kaṅkhituṁ=kaṅkhati vicikicchituṁ=vicikicchati kaṅkhanīyeva=kaṅkhanīya+eva ṭhāne=ṭhāna uppannā=uppanna
anussavena=anussava paramparāya=paramparā itikirāya=itikirā piṭakasampadānena=piṭakasampadāna ākāraparivitakkena=ākāraparivitakka
diṭṭhinijjhānakkhantiyā=diṭṭhinijjhānakkhanti bhabbarūpatāya=bhabbarūpatā samaṇo=samaṇa no=ahaṁ garūti=garu+iti
maññatha=maññati lobho=lobha purisassa=purisa uppajjamāno=uppajjati hitāya=hita ahitāya=ahita
attanāva=attā+eva jāneyyātha=jānāti ime=ima kusalā=kusala anavajjā=anavajja viññuppasatthā=viññuppasattha samattā=samatta samādinnā=samādinna
sukhāya=sukha saṁvattantīti=saṁvattati+iti upasampajja=upasampajjati vihareyyātha=viharati
mettāsahagatena=mettāsahagata cetasā=ceto disaṁ=disā pharitvā=pharati karuṇāsahagatena=karuṇāsahagata muditāsahagatena=muditāsahagata upekkhāsahagatena=upekkhāsahagata
paro=para loko=loka lokaṁ=loka sukatadukkaṭānaṁ=sukatadukkaṭa kammānaṁ=kamma phalaṁ=phala vipāko=vipāka athāhaṁ=atha+ahaṁ kāyassa=kāya bhedā=bheda
maraṇā=maraṇa sugatiṁ=sugati saggaṁ=sagga upapajjissāmīti=upapajjati+iti ayamassa=ima+ta paṭhamo=paṭhama assāso=assāsa adhigato=adhigata
diṭṭheva=diṭṭha+eva dhamme=dhamma averaṁ=avera abyāpajjhaṁ=abyāpajjha anīghaṁ=anīgha sukhiṁ=sukhī attānaṁ=attā pariharāmīti=pariharati+iti dutiyo=dutiya
saddhāti=saddhā+iti vadaṁ=vadati saccamanurakkhati=sacca+anurakkhati tveva=tu+eva ekaṁsena=ekaṁsa niṭṭhaṁ=niṭṭhā idameva=ima+eva saccaṁ=sacca moghamaññanti=mogha+añña+iti
luddho=luddha atthaṁ=attha andhatamaṁ=andhatama sahate=sahati naraṁ=nara
santaṁ=santa asantaṁ=asanta lobhaṁ=lobha lobhoti=lobha+iti pajānāsi=pajānāti
saṁvāsena=saṁvāsa sīlaṁ=sīla tañca=ta+ca dīghena=dīgha addhunā=addhā ittaraṁ=ittara
dveme=dvi+ima dve=dvi paccayā=paccaya sammādiṭṭhiyā=sammādiṭṭhi uppādāya=uppāda katame=katama parato=para ghoso=ghosa manasikāro=manasikāra
ādittaṁ=āditta ādittā=āditta āditto=āditta kiñca=kiṁ+ca rūpā=rūpa cakkhuviññāṇaṁ=cakkhuviññāṇa cakkhusamphasso=cakkhusamphassa
yampidaṁ=ya+pi+ima cakkhusamphassapaccayā=cakkhusamphassapaccaya vedayitaṁ=vedayita adukkhamasukhaṁ=adukkhamasukha tampi=ta+pi kena=kiṁ
rāgagginā=rāgaggi dosagginā=dosaggi mohagginā=mohaggi nibbindaṁ=nibbindati virāgā=virāga vimuttasmiṁ=vimutta vimuttamiti=vimutta+iti ñāṇaṁ=ñāṇa
udakena=udaka bahvettha=bahu+ettha nhāyatī=nhāyati jano=jana yamhi=ya saccañca=sacca+ca dhammo=dhamma brāhmaṇo=brāhmaṇa brāhmaṇassa=brāhmaṇa
rāgo=rāga doso=dosa itonidānā=itonidāna aratī=arati ratī=rati lomahaṁso=lomahaṁsa itojā=itoja
pātubhavanti=pātubhavati ātāpino=ātāpī jhāyato=jhāyati athassa=atha+ta vapayanti=vapayati sabbā=sabba sahetudhamman=sahetudhamma
yannūnāhaṁ=yannūna+ahaṁ yvāyaṁ=ya+ima mayā=ahaṁ abhisambuddho=abhisambuddha tameva=ta+eva sakkatvā=sakkaroti garuṁ=garuṁkaroti katvā=garuṁkaroti vihareyyan=viharati
diṭṭhe=diṭṭha diṭṭhamattaṁ=diṭṭhamatta bhavissati=hoti sute=suta sutamattaṁ=sutamatta mute=muta mutamattaṁ=mutamatta viññāte=viññāta viññātamattaṁ=viññātamatta
suññaṁ=suñña suñño=suñña attena=attā attaniyena=attaniya lokoti=loka+iti
daḷhe=daḷha khīle=khīla thambhe=thambha vāti=vā+iti kāyagatāya=kāyagatā satiyā=sati etaṁ=eta adhivacanaṁ=adhivacana
jātiyā=jāti jarāya=jarā maraṇena=maraṇa sokehi=soka paridevehi=parideva dukkhehi=dukkha domanassehi=domanassa upāyāsehi=upāyāsa ādittanti=āditta+iti vadāmi=vadati
passaṁ=passati sutavā=sutavā ariyasāvako=ariyasāvaka cakkhusmimpi=cakkhu+pi rūpesupi=rūpa+pi cakkhuviññāṇepi=cakkhuviññāṇa+pi cakkhusamphassepi=cakkhusamphassa+pi
khīṇā=khīṇa vusitaṁ=vusita kataṁ=kata karaṇīyaṁ=karaṇīya nāparaṁ=na+apara itthattāyāti=itthatta+iti pajānātī=pajānāti
samuṭṭhāya=samuṭṭhāti manovitakkā=manovitakka kumārakā=kumāraka dhaṅkamivossajanti=dhaṅka+iva+ossajati snehajā=snehaja attasambhūtā=attasambhūta nigrodhasseva=nigrodha+iva khandhajā=khandhaja
puthū=puthu visattā=visatta kāmesu=kāma māluvāva=māluvā+iva vitatāvane=vitata+vana naṁ=ta pajānanti=pajānāti vinodenti=vinodeti suṇohi=suṇāti duttaraṁ=duttara oghamimaṁ=ogha+ima taranti=tarati
atiṇṇapubbaṁ=atiṇṇapubba apunabbhavāyā=apunabbhava bāhiya tena=ta nevidha=na+eva+idha esevanto=eta+eva+anta dukkhassā=dukkha
āviñcheyya=āviñchati vammikaṁ=vammika pavekkhāmīti=pavisati+iti susumāro=susumāra udakaṁ=udaka ākāsaṁ=ākāsa ḍessāmīti=ḍeti+iti kukkuro=kukkura gāmaṁ=gāma siṅgālo=siṅgāla sīvathikaṁ=sīvathikā makkaṭo=makkaṭa vanaṁ=vana
cakkhunā=cakkhu disvā=passati piyarūpe=piyarūpa rūpe=rūpa nādhimuccati=na+adhimuccati appiyarūpe=appiyarūpa upaṭṭhitakāyassati=upaṭṭhitakāyassati appamāṇacetaso=appamāṇacetasa agāravo=agārava appatisso=appatissa
akusalā=akusala sāvajjā=sāvajja viññugarahitā=viññugarahita dukkhāya=dukkha pajaheyyātha=pajahati
panāyaṁ=pana+ima purisapuggalo=purisapuggala lobhena=lobha abhibhūto=abhibhūta pariyādinnacitto=pariyādinnacitta pāṇampi=pāṇa+pi adinnampi=adinna+pi paradārampi=paradāra+pi musāpi=musā+pi parampi=para+pi tathattāya=tathatta sa=ta dukkhāyā=dukkha
uddhamadho=uddhaṁ+adho sabbattatāya=sabbattatā sabbāvantaṁ=sabbāvanta vipulena=vipula mahaggatena=mahaggata appamāṇena=appamāṇa averena=avera abyāpajjhena=abyāpajjha
karoto=karoti karīyati=karoti pāpaṁ=pāpa panāhaṁ=pana+ahaṁ kassaci=koci cetemi=ceteti akarontaṁ=karoti maṁ=ahaṁ pāpakammaṁ=pāpakamma phusissatīti=phusati+iti tatiyo=tatiya
ubhayeneva=ubhaya+eva visuddhaṁ=visuddha samanupassāmīti=samanupassati+iti catuttho=catuttha
pahantvāna=pajahati lobhaneyye=lobhaneyya pahīyate=pahīyati tamhā=ta udabindūva=udabindu+iva pokkharā=pokkhara
saṁvohārena=saṁvohāra soceyyaṁ=soceyya āpadāsu=āpadā thāmo=thāma veditabbo=veditabba sākacchāya=sākacchā veditabbā=veditabba
`;

export const FORMS = new Map(
	FORM_LIST.trim()
		.split(/\s+/)
		.map((entry): [string, string[]] => {
			const [form, words] = entry.split("=");
			return [form, words ? words.split("+") : []];
		}),
);

/** Words that look alike. Each side is a word or a piece of one. */
export const LOOKALIKES: Array<[string, string]> = [
	["soka", "sota"],
	["soka", "loka"],
	["bhaya", "bhava"],
	["bhaya", "bhāra"],
	["bhava", "vibhava"],
	["saññā", "paññā"],
	["amata", "mata"],
	["mata", "mutta"],
	["mutta", "putta"],
	["mutti", "nati"],
	["sacca", "sabba"],
	["dibba", "sabba"],
	["pamāda", "appamāda"],
	["pamatta", "appamatta"],
	["nicca", "anicca"],
	["jāyati", "mīyati"],
	["jāta", "ajāta"],
	["eka", "eta"],
	["tathā", "yathā"],
	["yathā", "yadā"],
	["atha", "tathā"],
	["hi", "pi"],
	["natthi", "atthi"],
	["pana", "pada"],
	["phusati", "passati"],
	["saṅkhāra", "saṅkhitta"],
	["bandhana", "baddha"],
	["mettā", "mātā"],
	["virāga", "rāga"],
	["hita", "ahita"],
	["sagga", "magga"],
	["lobha", "loka"],
	["maraṇa", "saraṇa"],
	["uppajjati", "upapajjati"],
	["sukha", "sukhī"],
	["diṭṭha", "disā"],
	["phala", "pharati"],
	["santa", "asanta"],
	["luddha", "buddha"],
	["attha", "ettha"],
	["attha", "atthi"],
	["tadā", "yadā"],
	["nara", "para"],
	["sīla", "khīla"],
	["uppāda", "upādāna"],
	["dosa", "moha"],
	["rāga", "rati"],
	["rati", "arati"],
	["udaka", "ettha"],
	["yasmā", "tasmā"],
	["suta", "muta"],
	["suta", "putta"],
	["ñāṇa", "jana"],
	["kaṅkhā", "taṇhā"],
	["yato", "kuto"],
	["sucī", "sukhī"],
];

/** Words, and pieces of words, close enough in meaning that one is never a wrong answer for another. */
export const CLOSE: string[][] = [
	["cāga", "paṭinissagga", "anālaya", "mutti", "vimutti", "bhāranikkhepana", "virāga", "nibbāna", "yogakkhema"],
	["mutta", "vippamutta"],
	["adhigata", "anuppatta", "sacchikata"],
	["appamāṇa", "aparimāṇa"],
	["dukkhasamudaya", "dukkhasamuppāda"],
	["magga", "pada", "amatapada"],
	["ta", "eta", "ima", "ya"],
	["kho", "have", "hi", "eva", "pana", "ca", "pi", "atha"],
	["atthi", "hoti"],
	["anuvitakketi", "anuvicāreti"],
	["seyyathidaṁ", "yadidaṁ"],
	["sammāvāyāma", "sammappadhāna"],
	["anupāpuṇāti", "sacchikaroti", "phusati"],
	["seṭṭha", "anuttara"],
	["pañcupādānakkhandhā", "pañcakkhandhā"],
	["maccu", "antaka"],
	["dhīra", "sātatika", "daḷhaparakkama", "appamatta", "paṭissata"],
	["viññū", "cakkhumā", "buddha"],
	["samaṇa", "bhikkhu", "jhāyī"],
	["dukkhanirodha", "atikkama", "asesavirāganirodha"],
	["taṇhā", "chanda"],
	["ānāpānassati", "sammāsati"],
	["mānasa", "ceto", "viññāṇa"],
	["tathā", "evaṁ", "yathā"],
	["sakala", "sabba"],
	["sandiṭṭhika", "ehipassika", "veditabba"],
	["sammādiṭṭhi", "sammappaññā", "paññā"],
	["bahula", "sātatika"],
	["muccati", "nibbindati"],
	["ariya", "seṭṭha"],
	["puggala", "bhārahāra"],
	["sacca", "ariyasacca", "dhamma"],
	["samāna", "niya"],
	["deseti", "anusāsati"],
	["samudaya", "samuppāda"],
	["vāyāma", "padhāna", "parakkama"],
	["khaya", "virāga", "nirodha", "upasama"],
	["mittatā", "sahāyatā", "sampavaṅkatā"],
	["pamāṇa", "parimāṇa"],
	["rāga", "taṇhā", "kāma", "nandi", "abhinandī"],
	["sati", "anussati"],
	["diṭṭhi", "paññā", "anupassī"],
	["saññā", "anupassī"],
	["uttara", "ariya"],
	["bhava", "jāti", "jāta"],
	["kaṅkhati", "vicikicchati"],
	["anussava", "paramparā", "itikirā", "piṭakasampadāna"],
	["takkahetu", "nayahetu", "ākāraparivitakka", "diṭṭhinijjhānakkhanti", "takka", "naya", "parivitakka", "nijjhāna"],
	["kusala", "anavajja", "viññuppasattha"],
	["phala", "vipāka"],
	["sugati", "sagga"],
	["avera", "abyāpajjha", "anīgha"],
	["samatta", "samādinna", "adhigata", "anuppatta"],
	["purisa", "puggala"],
	["uppajjati", "upapajjati", "jāyati"],
	["uppanna", "jāta"],
	["maraṇa", "maccu", "antaka", "bheda"],
	["kiṁ", "katama"],
	["para", "paraṁ"],
	["hita", "sukha"],
	["maññati", "jānāti", "anuvitakketi", "anuvicāreti", "passati"],
	["upasampajjati", "anupāpuṇāti"],
	["pariharati", "anurakkhati"],
	["disā", "ṭhāna", "loka"],
	["natthi", "na", "mā"],
	["bhabbarūpatā", "garu"],
	["hetu", "ākāra", "mūla"],
	["diṭṭha", "sacchikata"],
	["ariya", "garu"],
	["para", "añña"],
	["mogha", "suñña"],
	["vadati", "vuccati", "deseti", "anusāsati"],
	["tu", "pana", "kho", "ca", "atha", "eva"],
	["tadā", "atha", "yadā"],
	["niṭṭhā", "nirodha"],
	["gacchati", "anupāpuṇāti", "upasampajjati", "phusati"],
	["attha", "hita", "sukha"],
	["nara", "purisa", "puggala", "jana"],
	["santa", "uppanna", "jāta"],
	["dīgha", "bahu", "bahula"],
	["paccaya", "hetu", "mūla", "nidāna", "takkahetu", "nayahetu"],
	["uppāda", "samudaya", "samuppāda", "dukkhasamudaya", "dukkhasamuppāda"],
	["anurakkhati", "pariharati"],
	["rāga", "rati", "taṇhā", "chanda", "lobha"],
	["dosa", "arati"],
	["virajjati", "nibbindati", "vimuccati", "muccati"],
	["vimutta", "mutta", "vippamutta"],
	["ñāṇa", "paññā", "viññāṇa", "sammappaññā"],
	["jana", "purisa", "puggala"],
	["kaṅkhā", "vicikicchā"],
	["pātubhavati", "uppajjati", "jāyati", "upapajjati", "hoti"],
	["pajānāti", "jānāti", "passati", "maññati"],
	["yato", "yasmā", "hi"],
	["yadā", "sace", "yato"],
	["jhāyati", "bhāvayati"],
	["ātāpī", "daḷhaparakkama", "appamatta", "sātatika"],
	["brāhmaṇa", "samaṇa", "jhāyī", "viññū"],
	["sakkaroti", "garuṁkaroti"],
	["abhisambuddha", "adhigata", "anuppatta", "sacchikata", "viññāta", "diṭṭha"],
	["suta", "muta", "viññāta", "diṭṭha"],
	["diṭṭhamatta", "sutamatta", "mutamatta", "viññātamatta"],
	["khīla", "thambha"],
	["daḷha", "dhīra"],
	["sati", "sammāsati"],
	["paṭissata", "kāyagatā"],
	["vedayita", "vedanā"],
	["sucī", "anavajja"],
	["bahu", "bahula", "sabba", "sakala"],
	["ettha", "ima", "ajjhattaṁ"],
	["nidāna", "hetu", "paccaya", "mūla", "samudaya"],
	["vuccati", "deseti"],
	["vapayati", "nirujjhati"],
	["itoja", "itonidāna", "jāta"],
	["ja", "jāti", "jāta"],
	["aggi", "āditta"],
	["upanissāya", "iti"],
];

/** A word with more than one meaning, asked with a line that decides which. */
export type SenseLine = { passageId: string; form: string; meaning: string };
export const SENSES: Record<string, { meanings: string[]; lines: SenseLine[] }> = {
	dhamma: {
		meanings: ["the teaching", "things, whatever there is", "subject to, of that nature", "a person who teaches"],
		lines: [
			{ passageId: "the-deathless", form: "dhammaṁ", meaning: "the teaching" },
			{ passageId: "noble-search", form: "jātidhammo", meaning: "subject to, of that nature" },
			{ passageId: "what-kondanna-saw", form: "samudayadhammaṁ", meaning: "subject to, of that nature" },
			{ passageId: "foremost-path", form: "dhammānaṁ", meaning: "things, whatever there is" },
			{ passageId: "safe-refuge", form: "dhammañca", meaning: "the teaching" },
			{ passageId: "feeding-the-fire", form: "dhammesu", meaning: "things, whatever there is" },
			{ passageId: "three-characteristics", form: "dhammā", meaning: "things, whatever there is" },
		],
	},
	saṅkhāra: {
		meanings: ["intentional constructs, one of the five aggregates", "all things that are conditioned", "the members of the community"],
		lines: [
			{ passageId: "aggregates-not-self", form: "saṅkhārā", meaning: "intentional constructs, one of the five aggregates" },
			{ passageId: "three-characteristics", form: "saṅkhārā", meaning: "all things that are conditioned" },
		],
	},
	pada: {
		meanings: ["foot", "path", "refuge"],
		lines: [
			{ passageId: "foremost-path", form: "dvipadānañca", meaning: "foot" },
			{ passageId: "appamada-deathless", form: "padaṁ", meaning: "path" },
		],
	},
};

/** Words from other discourses, made only of pieces the course teaches. */
export type NewWord = { word: string; meaning: string; pieces: string[] };
const n = (word: string, meaning: string, ...pieces: string[]): NewWord => ({ word, meaning, pieces });
export const NEW_WORDS: NewWord[] = [
	n("bhavanirodha", "the cessation of existence", "bhava", "nirodha"),
	n("bhavarāga", "passion for existence", "bhava", "rāga"),
	n("kāmarāga", "passion for sensual pleasures", "kāma", "rāga"),
	n("kāmabhava", "existence among sensual pleasures", "kāma", "bhava"),
	n("kāmupādāna", "clinging to sensual pleasures", "kāma", "upādāna"),
	n("rūpataṇhā", "craving for forms", "rūpa", "taṇhā"),
	n("dhammarāga", "passion for the teaching", "dhamma", "rāga"),
	n("dukkhakkhandha", "the mass of suffering", "dukkha", "khandha"),
	n("dukkhakkhaya", "the wearing away of suffering", "dukkha", "khaya"),
	n("taṇhākkhaya", "the wearing away of craving", "taṇhā", "khaya"),
	n("rāgakkhaya", "the wearing away of passion", "rāga", "khaya"),
	n("vedanānirodha", "the cessation of feeling", "vedanā", "nirodha"),
	n("viññāṇanirodha", "the cessation of consciousness", "viññāṇa", "nirodha"),
	n("saṅkhāranirodha", "the cessation of intentional constructs", "saṅkhāra", "nirodha"),
	n("jātinirodha", "the cessation of birth", "jāti", "nirodha"),
	n("lokanirodha", "the cessation of the world", "loka", "nirodha"),
	n("aniccasaññā", "the perception of impermanence", "anicca", "saññā"),
	n("dukkhasaññā", "the perception of suffering", "dukkha", "saññā"),
	n("anattasaññā", "the perception of not-self", "anattā", "saññā"),
	n("ādīnavasaññā", "the perception of the drawback", "ādīnava", "saññā"),
	n("virāgasaññā", "the perception of fading away", "virāga", "saññā"),
	n("nirodhasaññā", "the perception of cessation", "nirodha", "saññā"),
	n("aniccānupassī", "seeing impermanence", "anicca", "anupassī"),
	n("vedanānupassī", "seeing feelings", "vedanā", "anupassī"),
	n("nibbānagāmī", "leading to Nibbāna", "nibbāna", "gāmī"),
	n("amatagāmī", "leading to the deathless", "amata", "gāmī"),
	n("buddhānussati", "recollection of the Buddha", "buddha", "anussati"),
	n("dhammānussati", "recollection of the teaching", "dhamma", "anussati"),
	n("saṅghānussati", "recollection of the community", "saṅgha", "anussati"),
	n("sabbaloka", "the whole world", "sabba", "loka"),
	n("ariyamagga", "the noble path", "ariya", "magga"),
	n("maccupāsa", "death’s snare", "maccu", "pāsa"),
	n("kalyāṇadhamma", "of good character", "kalyāṇa", "dhamma"),
	n("paraloka", "the next world", "para", "loka"),
	n("kammaphala", "the fruit of a deed", "kamma", "phala"),
	n("kammavipāka", "the result of a deed", "kamma", "vipāka"),
	n("lobhakkhaya", "the wearing away of greed", "lobha", "khaya"),
	n("kusalamūla", "a root of what is wholesome", "kusala", "mūla"),
	n("lobhamūla", "rooted in greed", "lobha", "mūla"),
	n("sīlakkhandha", "the aggregate of virtue", "sīla", "khandha"),
	n("aññadiṭṭhika", "holding another view", "añña", "diṭṭhi"),
	n("dosakkhaya", "the wearing away of aversion", "dosa", "khaya"),
	n("mohakkhaya", "the wearing away of delusion", "moha", "khaya"),
	n("vedanāpaccaya", "with feeling as condition", "vedanā", "paccaya"),
	n("taṇhāpaccaya", "with craving as condition", "taṇhā", "paccaya"),
	n("mohamūla", "rooted in delusion", "moha", "mūla"),
];
