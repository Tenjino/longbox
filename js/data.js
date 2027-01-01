// The name people see. Change it here, in index.html and in manifest.webmanifest. Inside, storage and version names stay "longbox", so nobody loses a collection or misses an update.
export const APP = 'Boxdive';
// Built-in reference data: record sales, collecting terms, and the series list.
// Sales figures: CGC "Most Expensive Comic Books Ever Sold", updated 29 Sep 2026, plus the sources named on each row.
const W = 'https://upload.wikimedia.org/wikipedia/en/';
const CGC = 'https://www.cgcgrading.com/news/articles/most-valuable-comics-2XRk8PeU7nANJKgpJFEzIS/';
const s = (usd, grade, venue, date, url = CGC) => ({ usd, grade, venue, date, url });

export const VAULT = [
  { series: 'Action Comics', num: '1', year: 1938, pub: 'DC', why: 'First appearance of Superman. The book that started the superhero genre.', tags: ['Holy grail', 'Golden Age', 'First appearance'], chars: ['Superman', 'Lois Lane'], img: W + '5/5a/Action_Comics_1.jpg', sales: [s(15000000, 'CGC 9.0', 'Private sale', '2026-01')] },
  { series: 'Superman', num: '1', year: 1939, pub: 'DC', why: 'Superman gets the first solo superhero title.', tags: ['Holy grail', 'Golden Age', 'First issue'], chars: ['Superman'], img: W + 'a/a9/Cover_of_Superman_Comic_1st_Edition_-_Summer_1939.jpg', sales: [s(9120000, 'CGC 9.0', 'Heritage Auctions', '2025-11'), s(7000000, 'CGC 8.5', 'Private sale', '2026-02')] },
  { series: 'Batman', num: '1', year: 1940, pub: 'DC', why: 'First appearances of the Joker and Catwoman.', tags: ['Holy grail', 'Golden Age', 'First appearance', 'First issue'], chars: ['Batman', 'Robin', 'Joker', 'Catwoman'], img: W + '4/4d/BatmanComicIssue1%2C1940.png', sales: [s(6000000, 'CGC 9.4', 'Private sale', '2026-02')] },
  { series: 'Amazing Fantasy', num: '15', year: 1962, pub: 'Marvel', why: 'First appearance of Spider-Man.', tags: ['Holy grail', 'Silver Age', 'First appearance'], chars: ['Spider-Man'], img: W + '3/35/Amazing_Fantasy_15.jpg', sales: [s(3600000, 'CGC 9.6', 'Heritage Auctions', '2021-09'), s(573400, 'CGC 9.0', 'Landry Pop', '2026')] },
  { series: 'Captain America Comics', num: '1', year: 1941, pub: 'Marvel', why: 'First appearance of Captain America and Bucky.', tags: ['Holy grail', 'Golden Age', 'First appearance', 'First issue'], chars: ['Captain America', 'Bucky'], img: W + '9/9c/Captain_America_Comics-1_%28March_1941_Timely_Comics%29.jpg', sales: [s(3120000, 'CGC 9.4', 'Heritage Auctions', '2022-04'), s(716750, 'CGC 9.0', 'Heritage Auctions', '2026')] },
  { series: 'Marvel Comics', num: '1', year: 1939, pub: 'Marvel', why: 'The first Marvel comic. Introduces the original Human Torch.', tags: ['Holy grail', 'Golden Age', 'First issue'], chars: ['Human Torch', 'Namor'], img: '', sales: [s(2400000, 'CGC 9.4', 'ComicConnect', '2022-03'), s(675000, 'CGC 7.5', 'Heritage Auctions', '2023')] },
  { series: 'Detective Comics', num: '27', year: 1939, pub: 'DC', why: 'First appearance of Batman.', tags: ['Holy grail', 'Golden Age', 'First appearance'], chars: ['Batman'], img: W + 'b/bc/Detective_Comics_27_%28May_1939%29.png', sales: [s(2320000, 'CGC 7.0', 'Heritage Auctions', '2026-02')] },
  { series: 'Fantastic Four', num: '1', year: 1961, pub: 'Marvel', why: 'First Fantastic Four. The start of the Marvel Universe.', tags: ['Holy grail', 'Silver Age', 'First appearance', 'First issue'], chars: ['Fantastic Four'], img: W + 'e/ed/Fantastic_Four_vol.1-1_%28Nov._1961%29.jpg', sales: [s(2040000, 'CGC 9.6', 'Heritage Auctions', '2024-09'), s(600000, 'CGC 9.2', 'Heritage Auctions', '2025')] },
  { series: 'Tales of Suspense', num: '39', year: 1963, pub: 'Marvel', why: 'First appearance of Iron Man.', tags: ['Holy grail', 'Silver Age', 'First appearance'], chars: ['Iron Man'], img: W + 'c/c6/Tales_of_Suspense_39.jpg', sales: [s(2000000, 'CGC 9.8', 'ComicLink', '2023'), s(840000, 'CGC 9.8', 'Heritage Auctions', '2024')] },
  { series: 'All-Star Comics', num: '8', year: 1941, pub: 'DC', why: 'First appearance of Wonder Woman.', tags: ['Holy grail', 'Golden Age', 'First appearance'], chars: ['Wonder Woman'], img: '', sales: [s(1620000, 'CGC 9.4', 'Heritage Auctions', '2022-06'), s(1340000, 'CGC 9.4', 'Heritage Auctions', '2026')] },
  { series: 'The Amazing Spider-Man', num: '1', year: 1963, pub: 'Marvel', why: 'Spider-Man gets his own title. First J. Jonah Jameson.', tags: ['Holy grail', 'Silver Age', 'First issue'], chars: ['Spider-Man'], img: W + '5/54/AmazingSpider-Man1.jpg', sales: [s(1380000, 'CGC 9.8', 'Heritage Auctions', '2024-01')] },
  { series: 'Showcase', num: '4', year: 1956, pub: 'DC', why: 'First Barry Allen Flash. The book that opens the Silver Age.', tags: ['Key issue', 'Silver Age', 'First appearance'], chars: ['The Flash'], img: W + 'e/e4/Showcase4.JPG', sales: [s(900000, 'CGC 9.6', 'Heritage Auctions', '2024')] },
  { series: 'The X-Men', num: '1', year: 1963, pub: 'Marvel', why: 'First appearance of the X-Men and Magneto.', tags: ['Key issue', 'Silver Age', 'First appearance', 'First issue'], chars: ['X-Men', 'Magneto'], img: W + '9/99/The_X-Men_%28later_renamed_Uncanny_X-Men%29_-1_%28September_1963%29.png', sales: [s(871999, 'CGC 9.6', 'ComicConnect', '2022')] },
  { series: 'The Incredible Hulk', num: '1', year: 1962, pub: 'Marvel', why: 'First appearance of the Hulk, who starts out grey.', tags: ['Key issue', 'Silver Age', 'First appearance', 'First issue'], chars: ['Hulk'], img: W + '9/93/The_Incredible_Hulk_1_%28May_1962%29.jpg', sales: [s(825000, 'CGC 9.2', 'Heritage Auctions', '2024'), s(732000, 'CGC 9.2', 'Heritage Auctions', '2026-02')] },
  { series: 'The Brave and the Bold', num: '28', year: 1960, pub: 'DC', why: 'First appearance of the Justice League of America.', tags: ['Key issue', 'Silver Age', 'First appearance'], chars: ['Justice League'], img: '', sales: [s(810000, 'CGC 9.6', 'Heritage Auctions', '2024')] },
  { series: 'Detective Comics', num: '1', year: 1937, pub: 'DC', why: 'The title that gave DC its name.', tags: ['Key issue', 'Golden Age', 'First issue'], chars: [], img: '', sales: [s(638250, 'CGC 8.5', 'ComicConnect', '2026')] },
  { series: 'Journey into Mystery', num: '83', year: 1962, pub: 'Marvel', why: 'First appearance of Thor.', tags: ['Key issue', 'Silver Age', 'First appearance'], chars: ['Thor'], img: W + '6/64/Journey_into_Mystery_no._83_%28cover_art%29.jpg', sales: [s(480000, 'CGC 9.2', 'Heritage Auctions', '2026-06', 'https://mycomicscollection.com/en/blog/most-expensive-comics-2026/')] },
  { series: 'Flash Comics', num: '1', year: 1940, pub: 'DC', why: 'First appearances of the original Flash and Hawkman.', tags: ['Key issue', 'Golden Age', 'First appearance', 'First issue'], chars: ['The Flash', 'Hawkman'], img: W + '4/49/Flash_Comics_%28Jan._1940%29-1.jpg', sales: [s(450000, 'CGC 9.6', 'Private sale', '2010', 'https://en.wikipedia.org/wiki/First_appearance')] },
  { series: 'The Incredible Hulk', num: '181', year: 1974, pub: 'Marvel', why: 'First full appearance of Wolverine.', tags: ['Key issue', 'Bronze Age', 'First appearance'], chars: ['Wolverine', 'Hulk'], img: W + '1/14/The_Incredible_Hulk_Issue_181.jpg', sales: [s(146000, 'CGC 9.8', 'Record sale', '', 'https://estimonia.com/guides/collectibles/comic-book-value-guide')] },
  { series: 'Giant-Size X-Men', num: '1', year: 1975, pub: 'Marvel', why: 'First Storm, Nightcrawler and Colossus.', tags: ['Key issue', 'Bronze Age', 'First appearance', 'First issue'], chars: ['X-Men', 'Storm', 'Nightcrawler', 'Colossus', 'Wolverine'], img: W + '6/61/Giant-Size_X-Men_%28no._1_-_cover%29.jpg', sales: [
    s(26840, 'CGC 9.8', 'Heritage Auctions', '2026-05-07', 'https://shortboxed.com/product/UHJvZHVjdDowMzcwODc5MC1iYjkzLTRhYTktODM3MS1lNTM4NDhhMTE0MDk='), s(19520, 'CGC 9.8', 'Heritage Auctions', '2026-07-31', 'https://shortboxed.com/product/UHJvZHVjdDowMzcwODc5MC1iYjkzLTRhYTktODM3MS1lNTM4NDhhMTE0MDk='), s(23180, 'CGC 9.8', 'Heritage Auctions', '2026-11-19', 'https://shortboxed.com/product/UHJvZHVjdDowMzcwODc5MC1iYjkzLTRhYTktODM3MS1lNTM4NDhhMTE0MDk='), s(16470, 'CGC 9.8', 'Heritage Auctions', '2026-12-15', 'https://shortboxed.com/product/UHJvZHVjdDowMzcwODc5MC1iYjkzLTRhYTktODM3MS1lNTM4NDhhMTE0MDk=')] },
  { series: 'The Amazing Spider-Man', num: '300', year: 1988, pub: 'Marvel', why: 'First full appearance of Venom.', tags: ['Key issue', 'Copper Age', 'First appearance'], chars: ['Spider-Man', 'Venom'], img: '', sales: ['250:19', '400:21', '482:22', '299.99:22', '600:22'].map(x => { const [p, d] = x.split(':'); return s(+p, 'Raw', 'eBay', '2026-12-' + d, 'https://www.pricecharting.com/game/comic-books-amazing-spider-man/amazing-spider-man-300-1988'); }) },
  { series: 'The New Mutants', num: '98', year: 1991, pub: 'Marvel', why: 'First appearance of Deadpool.', tags: ['Key issue', 'Copper Age', 'First appearance'], chars: ['Deadpool', 'Cable'], img: '', sales: [['915', '01', 'Heritage Auctions'], ['1195', '02', 'eBay'], ['950', '13', 'eBay'], ['910', '14', 'eBay']].map(([p, d, v]) => s(+p, 'CGC 9.8', v, '2026-10-' + d, 'https://www.comicbuyingcenter.com/august-top-seller-new-mutants')) },
];

export const TERMS = [
  ['Holy grail', 'The rarest and most wanted comics of all. Most collectors never get to own one.'],
  ['Key issue', 'An issue that matters: a first appearance, an origin, a death or a major event.'],
  ['First appearance', 'The first comic a character is in. Usually the most valuable issue for that character.'],
  ['Golden Age', '1938 to 1956. Starts with Action Comics #1.'],
  ['Silver Age', '1956 to 1970. Starts with Showcase #4.'],
  ['Bronze Age', '1970 to the mid 1980s.'],
  ['Copper Age', 'Mid 1980s to about 1991. Some people count these years as Modern.'],
  ['Modern Age', 'About 1992 to today.'],
  ['CGC grade', 'A condition score from 0.5 to 10, given by a grading company.'],
  ['Slab', 'A graded comic sealed in a hard plastic case.'],
  ['Raw', 'A comic that has not been professionally graded.'],
  ['Pedigree', 'A copy from a famous original collection. Pedigree copies usually sell for more.'],
  ['Newsstand', 'A copy sold at newsstands, not comic shops. Often scarcer in top condition.'],
  ['Variant', 'The same issue printed with a different cover.'],
  ['Facsimile', 'A modern reprint made to look like the original. Worth far less, so check the small print inside.'],
];

// name | start year | publisher | main characters. The updater fetches every issue and cover for these.
export const SERIES = `The Amazing Spider-Man|1963|Marvel|Spider-Man
The Amazing Spider-Man|2018|Marvel|Spider-Man
The Amazing Spider-Man|2022|Marvel|Spider-Man
The Spectacular Spider-Man|1976|Marvel|Spider-Man
Web of Spider-Man|1985|Marvel|Spider-Man
Spider-Man|1990|Marvel|Spider-Man
Ultimate Spider-Man|2000|Marvel|Spider-Man
Ultimate Spider-Man|2024|Marvel|Spider-Man
Miles Morales: Spider-Man|2018|Marvel|Miles Morales,Spider-Man
Venom|2018|Marvel|Venom
Venom|2021|Marvel|Venom
Amazing Fantasy|1962|Marvel|Spider-Man
Marvel Team-Up|1972|Marvel|Spider-Man
The X-Men|1963|Marvel|X-Men
The Uncanny X-Men|1981|Marvel|X-Men,Wolverine
X-Men|1991|Marvel|X-Men
X-Men|2024|Marvel|X-Men
The New Mutants|1983|Marvel|New Mutants
X-Force|1991|Marvel|X-Force
X-Factor|1986|Marvel|X-Factor
Giant-Size X-Men|1975|Marvel|X-Men
Wolverine|1982|Marvel|Wolverine
Wolverine|1988|Marvel|Wolverine
Deadpool|1997|Marvel|Deadpool
Fantastic Four|1961|Marvel|Fantastic Four
The Avengers|1963|Marvel|Avengers
The Incredible Hulk|1962|Marvel|Hulk
The Incredible Hulk|1968|Marvel|Hulk
Immortal Hulk|2018|Marvel|Hulk
Iron Man|1968|Marvel|Iron Man
Tales of Suspense|1959|Marvel|Iron Man,Captain America
Captain America|1968|Marvel|Captain America
Captain America Comics|1941|Marvel|Captain America
Marvel Comics|1939|Marvel|Human Torch
Journey into Mystery|1952|Marvel|Thor
Thor|1966|Marvel|Thor
Daredevil|1964|Marvel|Daredevil
The Punisher|1987|Marvel|Punisher
Ghost Rider|1990|Marvel|Ghost Rider
Moon Knight|1980|Marvel|Moon Knight
Silver Surfer|1987|Marvel|Silver Surfer
Marvel Super Heroes Secret Wars|1984|Marvel|Avengers
The Infinity Gauntlet|1991|Marvel|Thanos,Avengers
Action Comics|1938|DC|Superman
Superman|1939|DC|Superman
Superman|2023|DC|Superman
Absolute Superman|2024|DC|Superman
Detective Comics|1937|DC|Batman
Batman|1940|DC|Batman
Batman|2011|DC|Batman
Batman|2016|DC|Batman
Absolute Batman|2024|DC|Batman
Batman: The Dark Knight|1986|DC|Batman
Legends of the Dark Knight|1989|DC|Batman
Batman Adventures|1992|DC|Batman,Harley Quinn
All-Star Comics|1940|DC|Wonder Woman
Sensation Comics|1942|DC|Wonder Woman
Wonder Woman|1942|DC|Wonder Woman
Wonder Woman|1987|DC|Wonder Woman
Wonder Woman|2023|DC|Wonder Woman
Absolute Wonder Woman|2024|DC|Wonder Woman
Flash Comics|1940|DC|The Flash
The Flash|1959|DC|The Flash
The Flash|1987|DC|The Flash
Showcase|1956|DC|The Flash
Green Lantern|1960|DC|Green Lantern
Green Lantern|2005|DC|Green Lantern
Justice League of America|1960|DC|Justice League
The Brave and the Bold|1955|DC|Justice League,Batman
The New Teen Titans|1980|DC|Teen Titans
Harley Quinn|2000|DC|Harley Quinn
Swamp Thing|1972|DC|Swamp Thing
Watchmen|1986|DC|Watchmen
The Sandman|1989|DC|Sandman
Crisis on Infinite Earths|1985|DC|Justice League`.split('\n').map(l => { const [name, year, pub, chars] = l.split('|'); return { name, year: +year, pub, chars: chars.split(',') }; });

// Names a hero is also known by, so a search for Flash finds Barry Allen
export const ALSO = { 'Hal Jordan': 'Green Lantern', 'John Stewart': 'Green Lantern', 'Guy Gardner': 'Green Lantern', 'Kyle Rayner': 'Green Lantern', 'Alan Scott': 'Green Lantern', 'Jessica Cruz': 'Green Lantern', 'Simon Baz': 'Green Lantern', 'Barry Allen': 'The Flash', 'Wally West': 'The Flash', 'Jay Garrick': 'The Flash', 'Tim Drake': 'Robin', 'Damian Wayne': 'Robin', 'Jason Todd': 'Red Hood', 'Dick Grayson': 'Nightwing', 'Barbara Gordon': 'Batgirl', 'Cassandra Cain': 'Batgirl', 'Stephanie Brown': 'Spoiler', 'Carol Danvers': 'Captain Marvel', 'Genis-Vell': 'Captain Marvel', 'Monica Rambeau': 'Spectrum', 'Miles Morales': 'Spider-Man', 'Ben Reilly': 'Scarlet Spider', 'Kaine': 'Scarlet Spider', 'Gwen Stacy': 'Ghost-Spider', 'Kamala Khan': 'Ms. Marvel', 'Sam Wilson': 'Falcon', 'Bucky Barnes': 'Winter Soldier', 'Jane Foster': 'Thor', 'Hank Pym': 'Ant-Man', 'Jean Grey': 'Phoenix', 'Betsy Braddock': 'Psylocke', 'Kwannon': 'Psylocke', 'Hank Hall': 'Hawk', 'Don Hall': 'Dove', 'Kent Nelson': 'Doctor Fate', 'Jim Corrigan': 'The Spectre', 'Patrick Mulligan': 'Toxin', 'Eddie Brock': 'Venom', 'Cletus Kasady': 'Carnage', 'Kon-El': 'Superboy', 'Al Pratt': 'The Atom', 'Ray Palmer': 'The Atom', 'Bart Allen': 'Impulse', 'Ted Kord': 'Blue Beetle', 'Huntress (Bertinelli)': 'Huntress', 'X-23': 'Wolverine', 'Amadeus Cho': 'Hulk' };
export const TEAMS = ['X-Men', 'Fantastic Four', 'Avengers', 'Justice League', 'Teen Titans'];
export const CHAR_HINTS = ['Spider-Man', 'Miles Morales', 'Venom', 'X-Men', 'Wolverine', 'Deadpool', 'Fantastic Four', 'Avengers', 'Hulk', 'Iron Man', 'Captain America', 'Thor', 'Daredevil', 'Punisher', 'Ghost Rider', 'Moon Knight', 'Silver Surfer', 'Superman', 'Supergirl', 'Batman', 'Robin', 'Nightwing', 'Joker', 'Catwoman', 'Harley Quinn', 'Wonder Woman', 'Flash', 'Green Lantern', 'Justice League', 'Teen Titans', 'Aquaman', 'Zatanna', 'Jessica Jones', 'Spawn', 'Black Panther', 'Black Widow', 'Doctor Strange', 'Scarlet Witch'];

export const slug = (name, year) => (name + '-' + year).toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^the-|-$/g, '');
