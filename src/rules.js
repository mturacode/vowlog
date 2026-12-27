// Finds the rules in what a person typed. Strict on purpose: a rule that was never given is worse than one that is only remembered.
const Q = '`"\'“”‘’「」『』';
/** Something that looks like a path, or a bare word that `known` recognises as a file or folder of this project. */
const TOKEN = new RegExp(`^[${Q}(（]*((?:\\.{0,2}/)?[\\w@.*[\\]+~-]+(?:/[\\w@.*[\\]+-]*)*)`, 'u');
const EXT = /\.(?:[cm]?[jt]sx?|json[c5l]?|ya?ml|toml|ini|cfg|conf|env(?:\.\w+)?|lock|mdx?c?|txt|rst|py|ipynb|rb|go|mod|sum|rs|java|kts?|swift|cc?|cpp|hpp?|cs|csproj|sln|fs|php|scala|exs?|erl|hs|lua|dart|sh|bash|zsh|ps1|sql|prisma|graphql|proto|r|jl|zig|nim|sol|vue|svelte|astro|html?|css|scss|sass|less|xml|svg|png|jpe?g|gif|webp|ico|pdf|csv|tsv|xlsx?|docx?|tf|hcl|gradle|properties|plist|dockerfile|gitignore|npmrc|tex|bib|cshtml|xaml|unity|prefab|\*)$/i;
const looksLikePath = (t) => (/\//.test(t) ? /[\w*]/.test(t) && !/^\d+\/\d+$/.test(t) && !/^(?:and|or|yes|no|i|if|his|her)\//i.test(t) && !/^\w+:\/\//.test(t) && !/^[A-Z]\w*\/[A-Z]\w*$/.test(t) : (/^\.[a-z][\w.-]+$/.test(t) || (/^[\w@*-][\w@.*-]*$/.test(t) && EXT.test(t))) && !/^(?:node|next|vue|three|express|nuxt|d3|chart|p5|discord)\.js$/i.test(t));

const FILLER = { en: /^(?:(?:any(?:thing)?|all|the|my|our|your|this|that|these|those|other|existing|of|in|inside|under|within|from|at|to|with|code|files?|folders?|director(?:y|ies)|modules?|either|both|even|on)\s+)+/i, x: /^(?:任何|文件夹?|目录|里的?|中的?|下的?|这个|那个|的|\s)+/ };
const JOIN = /^[`"'”’」』)）]*\s*(?:files?|folders?|director(?:y|ies)|文件夹?|目录|フォルダ|ファイル)?\s*(?:,\s*(?:and|or|ve|veya)\s+|,|、|，|\band\b|\bor\b|\bnor\b|\bve\b|\bveya\b|和|或|と|や|&)\s*/i;
/** Reads "a, b and c/" from the start of the text. Returns null when the text does not start with a path: "the behaviour of a.js" is not a rule about a.js. */
export function paths(text, known = () => null) {
  let s = text.trim(), rest = '', out = [];
  for (let i = 0; i < 12; i++) {
    s = s.replace(FILLER.en, '').replace(FILLER.x, ''); const m = TOKEN.exec(s); if (!m) break;
    let t = m[1].replace(/[.]+$/, ''); const hit = looksLikePath(t) ? t : known(t); if (!hit) break;
    out.push(hit); s = s.slice(m[0].length); rest = s; const j = JOIN.exec(s); if (!j) break; s = s.slice(j[0].length);
  }
  return out.length ? { paths: [...new Set(out)], rest: rest.replace(new RegExp(`^[${Q})）]+`, 'u'), '').trim() } : null;
}

const TAIL = /^(?:$|[,.!;:)、，。！]|(?:files?|folders?|director(?:y|ies)|modules?|at all|please|pls|yet|again|ever|anymore|either|now|for now|for the moment|until (?:i|we|you ask)|without|unless i|as|since|because|it'?s|they|these|that|this|just|only|or|and|but|in this|here|文件夹?|目录|里的?|中的?|下的?|任何|代码|内容)(?:\W|$|\p{Script=Han}))/iu;
const HEDGE = /\b(?:if|when(?:ever)?|unless(?! i\b)|until (?!i\b|we\b|you ask))\b/i;
const NOT = "(?:do\\s*n[o']?t|do not|don[’']?t|never|must\\s?n[o']?t|must not|should\\s?n[o']?t|should not|shouldn[’']?t|cannot|can't|can not)(?:\\s+(?:you|ever|please|even|start|try to|go and))*";
const EDIT = '(?:touch(?:ing)?|edit(?:ing)?|chang(?:e|ing)|modify(?:ing)?|alter(?:ing)?|rewrit(?:e|ing)|refactor(?:ing)?|overwrit(?:e|ing)|updat(?:e|ing)|mess(?:ing)? with)', GONE = '(?:delet(?:e|ing)|remov(?:e|ing)|renam(?:e|ing)|mov(?:e|ing))';
const END = "(?=\\s*(?:$|[,!;:)，。！]|[.](?:\\s|$)|(?:anything|any(?: of)?|it|this|that|them|these|those|the changes?|changes?|my|yet|now|for|until|till|without|unless|automatically|by yourself|on your own|yourself|or|and|but|again|at all|please|to git|to github|to remote|either|as|since|because|before|after|directly|i'?ll|i will|just|so|automatically|before|after)\\b))";
const re = (s, f = 'i') => new RegExp(s, `${f}u`);

/** [kind, pattern]. A pattern with a named group `at` is followed by a path, one with `pre` has the path before it. */
const EN = [
  ['only', re(`${NOT}\\s+${EDIT}\\s+(?:anything|any files?|any code|files?|code|any other files?)\\s+(?:outside(?: of)?|other than|except(?: for)?|besides|but|beyond)\\s+(?<at>.+)`)],
  ['only', re(`(?:^|\\b(?:please|you (?:can|may|should|must)|so|and|but)\\s+)(?:only\\s+${EDIT}|${EDIT}\\s+only|limit (?:your(?:self)?|all)?\\s*(?:changes|edits)?\\s*to|(?:only )?work only in|stay (?:inside|within|in)|keep (?:all |your )?(?:changes|edits) (?:to|in|inside|within))\\s+(?<at>.+)`)],
  ['keep', re(`${NOT}\\s+(?:${EDIT}|${GONE})(?:\\s*(?:,|or|and|/)\\s*(?:${EDIT}|${GONE}))*\\s+(?<at>.+)`)],
  ['keep', re(`\\bwithout\\s+(?:${EDIT})(?:\\s*(?:,|or|and)\\s*(?:${EDIT}|${GONE}))*\\s+(?<at>.+)`)],
  ['keep', re(`\\b(?:no|zero)\\s+(?:changes?|edits?|modifications?)\\s+(?:to|in|on)\\s+(?<at>.+)`)],
  ['keep', re(`(?:^|\\b(?:and|but|please|just)\\s+)(?:leave|keep)\\s+(?<at>.+?)\\s+(?:alone|untouched|unchanged|unmodified|as[- ]is|as it is|as they are)\\b`)],
  ['keep', re(`^(?<at>.+?)\\s+(?:is|are|stays?)\\s+(?:off[- ]limits|read[- ]only|frozen)\\b`)],
  ['freeze', re(`${NOT}\\s+(?:actually\\s+)?(?:${EDIT}|write|make|create(?=\\s*(?:/|,|or|and)))(?:\\s*(?:,|/)?\\s*(?:or|and)?\\s*(?:${EDIT}|${GONE}|create|write|add|stage))*\\s+(?:any\\s*thing|nothing|(?:(?:any|my|the|your|any of my|any of the|these)\\s+)*(?:code(?:base)?(?: files?| base)?|files?|(?:code |file )?(?:changes?|edits?|modifications?)))(?=\\s*(?:$|[,.!;:()，。-]|(?:yet|now|for now|as of now|just|only|i|we|at this|at the moment|please|until i|until we|here|first|before|without|and|but|or|in this|this time)\\b))`)],
  ['commit', re(`${NOT}\\s+(?:git\\s+)?(?:make (?:any |a )?commits?|commit)${END}`)], ['commit', re(`(?:^|\\b(?:and|but|with|please)\\s+|,\\s*)(?:no|without (?:any )?)\\s*(?:git\\s+)?commit(?:s|ting)?${END}`)],
  ['push', re(`${NOT}\\s+(?:commit\\s*(?:,|or|and|nor)\\s*)?(?:git\\s+)?push(?:\\s+(?:anything|it|this|that))?(?:\\s+(?:directly\\s+)?(?:to|on)\\s+(?:the\\s+)?[\`'"]?(?:origin[/ ])?(?<branch>main|master|develop|production|prod)\\b[\`'"]?)?${END.replace('(?:$', '(?:$|[`\'"]|(?:branch)\\b')}`)], ['push', re(`(?:^|\\b(?:and|but|with|please)\\s+|,\\s*|\\bcommits?\\s+or\\s+)(?:no|without)\\s+(?:git\\s+)?push(?:es|ing)?${END}`)],
  ['deps', re(`(?:${NOT}\\s+(?:add|install|introduce|bring in|pull in|use)|without\\s+(?:adding|installing|introducing)|(?:^|\\b(?:and|but|with|please)\\s+|,\\s*)no)\\s+(?:any\\s+)?(?:(?:new|extra|additional|more|other|external|third[- ]party|npm|pip)\\s+)+(?:\\w+\\s+)?(?:dependenc(?:y|ies)|deps|packages?|librar(?:y|ies)|modules?)\\b`)], ['deps', re(`${NOT}\\s+(?:add|install|introduce)\\s+(?:any\\s+)?(?:dependenc(?:y|ies)|deps|packages?|librar(?:y|ies))\\b`)], ['deps', re(`${NOT}\\s+install\\s+anything\\b`)],
  ['files', re(`(?:${NOT}\\s+(?:create|add|make|write)|without\\s+(?:creating|adding)|(?:^|\\b(?:and|but|with|please)\\s+|,\\s*)no)\\s+(?:any\\s+)?(?:new|extra|additional|more)\\s+(?:files?)\\b(?!\\s+(?:in|under|inside|to|for|called|named|types?|like|with))`)],
  ['delete', re(`${NOT}\\s+(?:delete|remove)\\s+(?:anything|any(?: of the| of my)? files?|files?|any existing files?)${END}`)],
];
const TR = [
  ['freeze', re(`(?:^|[\\s,])(?:kod(?:u|a|lara|lar[ıi])?|hi[çc]bir [şs]ey[ei]?|bir [şs]ey[ei]?|dosya(?:lar[ıa]|lara))\\s+(?:sak[ıi]n\\s+)?(?:de[ğg]i[şs]tirme|dokunma|elleme|yazma)(?:y[ıi]n|yin)?(?=\\s*$|[,.!;]|\\s+(?:sadece|ama|ve|hen[üu]z|daha|[şs]imdilik|kanka)\\b)`)], ['freeze', re(`(?:^|[\\s,])de[ğg]i[şs]iklik\\s+yapma(?:y[ıi]n)?(?=\\s*$|[,.!;]|\\s+(?:sadece|ama|ve|hen[üu]z|daha|[şs]imdilik|kanka)\\b)`)],
  ['only', re(`(?:^|[\\s,])(?:sadece|yaln[ıi]zca|yaln[ıi]z)\\s+(?<at>.+?)(?:\\s+(?:i[çc]inde(?:ki)?|alt[ıi]nda(?:ki)?|klas[öo]r[üu]\\S*|dosyas[ıi]\\S*|dizini\\S*|dosyalar\\S*|kodlar\\S*))*\\s+(?:de[ğg]i[şs]iklik yap|de[ğg]i[şs]tir|d[üu]zenle|dokun|[çc]al[ıi][şs])(?:\\s*$|[,.!]|\\s+(?:ama|ve|l[üu]tfen)\\b)`)],
  ['keep', re(`(?<at>\\S+?(?:\\s*(?:,|ve|veya)\\s*\\S+?)*)(?:['’][a-zçğıöşü]+)?(?:\\s+(?:i[çc]inde(?:ki)?|alt[ıi]nda(?:ki)?|klas[öo]r\\S*|dosya\\S*|dizin\\S*|kod\\S*|[şs]eyler\\S*|hi[çc]bir|[şs]eye?|sak[ıi]n|asla|kesinlikle|l[üu]tfen))*\\s+(?:dokunma(?:y[ıi]n)?|elleme(?:yin)?|de[ğg]i[şs]tirme(?:yin)?|d[üu]zenleme(?:yin)?|silme(?:yin)?|bozma(?:y[ıi]n)?|kar[ıi][şs]ma)(?:\\s*$|[,.!;]|\\s+(?:ama|ve|l[üu]tfen|sak[ıi]n|kanka|bak|tamam)\\b)`)],
  ['commit', re(`\\bcommit(?:\\s+(?:at|et|yap)ma(?:y[ıi]n)?|leme(?:yin)?)(?=\\s*$|[,.!;]|\\s+(?:ama|ve|sak[ıi]n|hen[üu]z|daha|l[üu]tfen|push|kanka)\\b)`)], ['push', re(`\\bpush(?:\\s+(?:at|et|yap)ma(?:y[ıi]n)?|lama(?:y[ıi]n)?)(?=\\s*$|[,.!;]|\\s+(?:ama|ve|sak[ıi]n|hen[üu]z|daha|l[üu]tfen|kanka)\\b)`)],
  ['deps', re(`\\b(?:yeni|ek|ekstra)\\s+(?:bir\\s+)?(?:paket|k[üu]t[üu]phane|ba[ğg][ıi]ml[ıi]l[ıi]k|dependency)\\s+(?:ekleme|kurma|y[üu]kleme)(?:yin|y[ıi]n)?(?=\\s*$|[,.!;]|\\s)`)], ['files', re(`\\byeni\\s+dosya\\s+(?:olu[şs]turma|a[çc]ma|ekleme|yaratma)(?:yin|y[ıi]n)?(?=\\s*$|[,.!;]|\\s)`)], ['delete', re(`(?:hi[çc]bir|dosya)\\s*(?:[şs]eyi?|dosyay[ıi]|dosyalar[ıi])?\\s+silme(?:yin)?(?=\\s*$|[,.!;])`)],
];
const NO = '(?:不要|别|別|不许|不准|禁止|不能|不可以|请勿|勿|千万别)(?:再|去|随便|擅自|自动|直接)*';
const ZH = [
  ['freeze', re(`(?:${NO}|不)\\s*(?:去|自己)?(?:改动|改動|修改|更改|编辑|編輯|改|动|動|写|寫)(?:到)?\\s*(?:任何|我的?|这些|這些|的|一下)*\\s*(?:代码|代碼|程式碼|程式|文件|檔案|东西|東西|code)(?=\\s*(?:$|[,，。！!;；、~～()（）]|先|只|就|，|告诉|直接))`)], ['freeze', re(`^(?:请|請|你|先|现在|現在|这次|記住|\\s)*先(?:你)?(?:${NO})\\s*(?:改动|改動|修改|更改|改|动|動)(?=\\s*(?:$|[,，。！!;；~～]))`)],
  ['only', re('(?:只|仅|仅仅)(?:能|许|允许|可以|需要?|要)?(?:在)?(?:改动?|修改|编辑|动|更改)\\s*(?<at>.+)')], ['only', re(`${NO}(?:改动?|修改|编辑|动|碰|更改)\\s*(?<at>.+?)\\s*(?:以外|之外|外)`)], ['keep', re(`${NO}(?:改动|改|修改|编辑|动|碰|触碰|更改|删除|删|重构|覆盖)(?:到)?\\s*(?<at>.+)`)],
  ['commit', re(`${NO}\\s*(?:git\\s*)?(?:提交|commit)(?=\\s*(?:$|[,，。！!;；、]|代码|任何|到|git|和|或|也|了|，|push|推送))`)], ['push', re(`${NO}\\s*(?:(?:提交|commit)(?:和|或|、|也不要)\\s*)?(?:git\\s*)?(?:推送|push)(?=\\s*(?:$|[,，。！!;；、]|代码|任何|到|上去))`)],
  ['deps', re(`${NO}(?:安装|添加|增加|引入|加|装|使用)(?:任何)?(?:新增?|额外|其他|第三方)?的?(?:依赖|包|库|第三方库)`)], ['files', re(`${NO}(?:新建|创建|新增|生成)(?:任何)?(?:新|额外)?的?文件(?!夹)`)], ['delete', re(`${NO}删除?(?:任何)?(?:东西|文件)`)],
];
const JA = [['only', re('(?<at>\\S+?)\\s*(?:の中|フォルダ|ファイル|ディレクトリ|配下)?\\s*(?:だけ|のみ)(?:を)?(?:変更|編集|修正)')], ['keep', re('(?<at>\\S+?)\\s*(?:の中|フォルダ|ファイル|ディレクトリ|配下)*\\s*(?:には|は|を|に)\\s*(?:絶対に?)?(?:変更し|編集し|修正し|削除し|触ら|いじら|変え)ない(?:で|こと)')], ['commit', re('(?:コミット|commit)(?:は|を)?しないで')], ['push', re('(?:プッシュ|push)(?:は|を)?しないで')], ['deps', re('(?:依存(?:関係|ライブラリ|パッケージ)?|パッケージ|ライブラリ)(?:は|を)?(?:追加し|増やさ|インストールし)ないで')], ['files', re('新(?:しい|規)\\s*ファイル(?:は|を)?(?:作ら|作成し)ないで')]];
const KO = [['only', re('(?<at>\\S+?)(?:\\s*(?:폴더|파일|안|내))*만\\s*(?:수정|변경|편집)')], ['keep', re('(?<at>\\S+?)(?:\\s*(?:폴더|파일|안))*(?:은|는|을|를|에)?\\s*(?:절대\\s*)?(?:건드리지|수정하지|변경하지|고치지|삭제하지|바꾸지|손대지)\\s*(?:마|말)')], ['commit', re('(?:커밋|commit)(?:은|을)?\\s*하지\\s*(?:마|말)')], ['push', re('(?:푸시|push)(?:는|를)?\\s*하지\\s*(?:마|말)')], ['deps', re('(?:패키지|라이브러리|의존성)(?:는|를|을)?\\s*(?:추가하지|설치하지)\\s*(?:마|말)')], ['files', re('새\\s*파일(?:은|을)?\\s*(?:만들지|생성하지)\\s*(?:마|말)')]];
const LANGS = [EN, TR, ZH, JA, KO];

/** Words that make a sentence a standing rule even when nothing can check it. */
const STANDING = /\b(?:from now on|for the rest of (?:this|the)|whatever you do|at all times)\b|(?:^|[,;]\s*|\b(?:please|and|but)\s+)(?:always|never)\s+\w|\b(?:bundan sonra|bundan b[öo]yle)\b|(?:^|\s)(?:asla|her zaman)\s|从现在(?:开始|起)|今后|以后(?:都|不要|请)|始终|永远(?:不要|别)|今後は|これからは|앞으로는?|항상/iu;
/** A plain "don't" about something no program can recognise, like "the login flow". */
const DONT = new RegExp(`(?:^|[,;:(]\\s*|\\b(?:please|and|but)\\s+)(?:please\\s+)?${NOT}\\s+(?:${EDIT}|${GONE}|create|add|install|use|run)\\s+\\w|(?:不要|别|別|不许|禁止|请勿|千万别)(?:再|去|随便|擅自|自动|直接)*\\s*(?:改|动|動|修改|删|刪|创建|新建|安装)|\\S\\s+(?:dokunma|elleme|de[ğg]i[şs]tirme|silme|kullanma|ekleme)(?:y[ıi]n|yin)?\\s*(?:$|[,.!])`, 'iu');
const LIFT = [
  ['commit', /(?:\b(?:you (?:can|may)(?: now)?|go ahead and|ok(?:ay)?,? (?:now )?|now|please|then|and)\s+(?:git\s+)?commit\b|^(?:git\s+)?commit(?:\s+(?:it|this|everything|all|the|and|now|your)\b|\s*$|\s*[,.!])|\bcommit(?:\s+(?:at|et)(?:abilirsin)?|le(?:yebilirsin)?)(?=\s*$|[\s,.!])|可以(?:提交|commit)|(?:提交|commit)吧|コミットして|커밋해)/iu],
  ['push', /(?:\b(?:you (?:can|may)(?: now)?|go ahead and|ok(?:ay)?,? (?:now )?|now|please|then|and)\s+(?:git\s+)?push\b|^(?:git\s+)?push(?:\s+(?:it|this|everything|to|the|now|your)\b|\s*$|\s*[,.!])|\bpush(?:\s+(?:et)(?:ebilirsin)?|la(?:yabilirsin)?)(?=\s*$|[\s,.!])|可以(?:推送|push)|(?:推送|push)吧|プッシュして|푸시해)/iu],
  ['deps', /\b(?:you (?:can|may)(?: now)?|go ahead and|ok to|fine to)\s+(?:add|install)\b|可以(?:安装|添加|引入)|(?:kurabilirsin|y[üu]kleyebilirsin|paket ekleyebilirsin)/iu],
  ['files', /\b(?:you (?:can|may)(?: now)?|go ahead and|ok to|fine to)\s+(?:create|add)\s+(?:a |the |new |any )*(?:new )?files?\b|可以(?:新建|创建)|dosya (?:olu[şs]turabilirsin|a[çc]abilirsin)/iu],
  ['delete', /\b(?:you (?:can|may)(?: now)?|go ahead and|ok to|fine to)\s+(?:delete|remove)\b|可以删|silebilirsin/iu],
];
const LIFT_PATH = [new RegExp(`\\b(?:you (?:can|may)(?: now)?|go ahead and|ok(?:ay)? to|fine to)\\s+(?:${EDIT}|${GONE})\\s+(?<at>.+)`, 'iu'), /可以(?:改动?|修改|编辑|动|碰)\s*(?<at>.+)/u, /(?<at>\S+?)(?:['’][a-zçğıöşü]+)?(?:\s+(?:klas[öo]r\S*|dosya\S*))*\s+(?:dokunabilirsin|de[ğg]i[şs]tirebilirsin|d[üu]zenleyebilirsin)/iu];

/** What the person wrote, without what they pasted: code blocks, quotes, logs and tags. */
export function own(text) {
  return String(text ?? '').replace(/\r/g, '').replace(/```[\s\S]*?(?:```|$)/g, '\n').replace(/<(\w[\w-]*)[^>]*>[\s\S]*?<\/\1>/g, '\n').split('\n').filter((l) => !/^\s*(?:>|\||at |\$ |[+-]{3} |@@|\d{4}-\d\d-\d\d|\/\/|#include|import |from \S+ import|warning:|error:)/i.test(l) && l.length < 1200).join('\n');
}
const clauses = (t) => own(t).split(/\n|(?<=[.!?;])\s+|(?<=[。！？；])|,?\s+(?=but\b|ama\b|fakat\b)|[,，]\s*(?=(?:and |but |also |please )?(?:do not|don'?t|don’t|never|only|leave|不要|别|只|但))|\s+and\s+(?=(?:do not|don'?t|don’t|never)\b)/iu).map((s) => s.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, '').replace(/^(?:but|ama|fakat|and|also)\s+/i, '').trim()).filter((s) => s.length > 3 && s.length < 400);
/** Somebody else's rule, or a question, is not a rule for the agent. */
const NOT_MINE = /[?？]\s*$|^\s*(?:why|how|what|should (?:i|we)|is it|are you|did you|can you explain|neden|niye|为什么|是否|なぜ|왜)\b|\b(?:he|she|it|they|users?|people|customers?|the (?:app|script|code|test|function|button|api|error|doc|docs|readme|user|model)) (?:\w+ )?(?:do not|don'?t|doesn'?t|does not|never|cannot|can't|should|must)\b|\b(?:i|we) (?:do not|don'?t|didn'?t|never|can'?t|cannot)\b|\b(?:says?|said|means|error|warning)\b[^,]*\b(?:do not|don'?t|never)\b|\bno .{0,40}\b(?:needed|required|necessary)\b|\bnever ?mind\b|\b(?:you|why) (?:didn'?t|did not|don'?t seem)\b/iu;

/** Returns [{kind, paths?, branch?, said}]. kind "note" is remembered but cannot be checked. */
export function find(text, { known } = {}) {
  // A long message is mostly pasted: a skill, a spec, a log. Only what a program can check is taken from it.
  const typed = own(text).length <= 1500, out = [], seen = new Set(), add = (r) => { const k = JSON.stringify([r.kind, r.paths, r.branch, r.kind === 'note' ? r.said : 0]); if (!seen.has(k)) { seen.add(k); out.push(r); } };
  for (const c of clauses(text)) {
    if (NOT_MINE.test(c)) continue; const said = c.slice(0, 200), found = [];
    const hedged = HEDGE.test(c);
    for (const lang of LANGS) for (const [kind, p] of lang) {
      const m = p.exec(c); if (!m) continue;
      if (m.groups?.at === undefined) { if (!found.some((r) => r.kind === kind)) found.push({ kind, ...(m.groups?.branch ? { branch: m.groups.branch.toLowerCase() } : {}), said }); continue; }
      const got = paths(m.groups.at, known); if (!got || !TAIL.test(got.rest) || found.some((r) => r.kind === 'only' || r.kind === 'keep')) continue; found.push({ kind, paths: got.paths, said });
    }
    if (/\bcommit\s*(?:,|or|and|nor)\s*push\b/i.test(c) && found.some((r) => r.kind === 'push') && !found.some((r) => r.kind === 'commit')) found.push({ kind: 'commit', said });
    // "unless", "if", "when": the condition is beyond a program, so it is kept as a reminder only.
    if (found.length && hedged) typed && add({ kind: 'note', said }); else if (found.length) found.forEach(add); else if (typed && (STANDING.test(c) || DONT.test(c)) && c.split(/\s+/).length > 2 | /\p{Script=Han}/u.test(c)) add({ kind: 'note', said });
  }
  return out;
}

/** Which kinds of rules, and which paths, the person has just given free. */
export function lifted(text, { known } = {}) {
  const kinds = new Set(), free = [];
  for (const c of clauses(text)) {
    if (/[?？]\s*$/.test(c) || new RegExp(NOT, 'iu').test(c) || new RegExp(NO, 'u').test(c)) continue;
    for (const [k, p] of LIFT) if (p.test(c)) kinds.add(k); for (const p of LIFT_PATH) { const m = p.exec(c), g = m && paths(m.groups.at, known); if (g) free.push(...g.paths); }
  }
  return { kinds, paths: free };
}
