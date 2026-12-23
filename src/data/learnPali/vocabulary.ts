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
	w("v", "anurakkhati", "to protect"),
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
];

/**
 * Which words each form in the passages stands for. Two joined by “+” have run
 * together. A form that is already a word’s id is left out. An empty one is a
 * name, which is not asked.
 */
const FORM_LIST = `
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
];
