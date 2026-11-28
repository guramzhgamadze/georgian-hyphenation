/**
 * Georgian Hyphenation Library
 * Browser + Node.js Compatible (ES Module)
 *
 * The single source of truth for the version is package.json.
 */

/**
 * Harmonic clusters: a stop and the velar or uvular of its series, voiced,
 * aspirated or ejective, and the voiced fricatives ზღ, ჟღ. Each is said as
 * one sound, so a break never falls inside one.
 */
const HARMONIC_PAIRS = new Set([
  'ბღ', 'დღ', 'ძღ', 'ჯღ',
  'ფხ', 'თხ', 'ცხ', 'ჩხ',
  'პყ', 'ტყ', 'წყ', 'ჭყ',
  'ზღ', 'ჟღ'
]);
const SONORANTS = 'ვრლმნ';

/**
 * Verbal prefixes, longest first so გამო- is taken before გა-. After one,
 * the consonants that follow open the next syllable (შე-ყროლ-დეს).
 */
const PREVERBS = [
  'გარდა', 'გადმო', 'წარმო', 'გამო', 'შემო', 'წამო', 'ჩამო', 'აღმო', 'გადა', 'ამო', 'შთა',
  'გა', 'და', 'შე', 'მო', 'მი', 'წა', 'ჩა'
];
/** Case endings and postpositions, with the particles that may follow them */
const ENDING = /([ა-ჺ])(ში|თანა|თან|თვის|თჳს|მდე|ზედა|ზე|გან|დან|თა)(ჲ|ც|ცა|აც|ო)?$/;

/** Prefixes ending in a consonant, and the pronouns მის, შენ, that would read as გა-, წა-, მი-, შე- */
const NOT_PREFIXED = ['გან', 'გარ', 'წარ', 'შემ', 'შენ', 'მის'];

export default class GeorgianHyphenator {
  constructor(hyphenChar = '\u00AD', options = {}) {
    this.hyphenChar = hyphenChar;
    this.debug = !!options.debug;
    this.vowels = 'აეიოუჱჳ';
    this.leftMin = 2;
    this.rightMin = 2;

    // ოპტიმიზაცია: გამოყენებულია Set სწრაფი ძებნისთვის (O(1))
    this.harmonicClusters = new Set([
      'ბლ', 'ბრ', 'ბღ', 'ბზ', 'გდ', 'გლ', 'გმ', 'გნ', 'გვ', 'გზ', 'გრ',
      'დრ', 'თლ', 'თრ', 'კლ', 'კმ', 'კნ', 'კრ', 'კვ', 'მტ', 'პლ', 'პრ',
      'ჟღ', 'რგ', 'სწ', 'სხ', 'ტკ', 'ტრ', 'ფლ', 'ფრ', 'ფქ', 'ფშ', 'ქლ',
      'ქნ', 'ქვ', 'ქრ', 'ღრ', 'ყლ', 'ყრ', 'შთ', 'ჩქ', 'ჩრ', 'ცნ', 'ცრ',
      'ცვ', 'ძგ', 'ძვ', 'ძღ', 'წლ', 'წრ', 'წნ', 'წკ', 'ჭკ', 'ჭრ', 'ჭყ',
      'ხლ', 'ხმ', 'ხნ', 'ხვ', 'ჯგ'
    ]);

    this.dictionary = new Map();
    this.dictionaryLoaded = false;
  }

  /**
   * შლის არსებულ დამარცვლის სიმბოლოებს (Sanitization)
   * Preserves regular hyphens (-) so compound words stay intact.
   */
  _stripHyphens(text) {
    if (!text) return '';
    let result = text.replace(/[\u00AD\u200B]/g, '');
    if (this.hyphenChar !== '\u00AD' && this.hyphenChar !== '-') {
      const escaped = this.hyphenChar.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      result = result.replace(new RegExp(escaped, 'g'), '');
    }
    return result;
  }

  /**
   * ტვირთავს მომხმარებლის dictionary-ს
   */
  loadLibrary(data) {
    if (data && typeof data === 'object') {
      Object.entries(data).forEach(([word, hyphenated]) => {
        this.dictionary.set(word, hyphenated);
      });
    }
  }

  /**
   * ტვირთავს default dictionary-ს (Browser + Node.js compatible)
   *
   * The dictionary URL/path is resolved relative to this module via
   * import.meta.url, so it always matches the installed package version —
   * whether served from a CDN, a bundler, or the local filesystem.
   *
   * @param {string} [source] - Optional custom URL (browser) or file path (Node.js)
   */
  async loadDefaultLibrary(source) {
    if (this.dictionaryLoaded) return;

    // Browser Environment
    if (typeof window !== 'undefined' && typeof fetch !== 'undefined') {
      try {
        const url = source || new URL('../../data/exceptions.json', import.meta.url);
        const response = await fetch(url);

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }

        const data = await response.json();
        this.loadLibrary(data);
        this.dictionaryLoaded = true;

        if (this.debug) {
          console.log(`Georgian Hyphenation: dictionary loaded (${this.dictionary.size} words)`);
        }
      } catch (error) {
        console.warn('Georgian Hyphenation: dictionary not available, using algorithm only');
        console.warn('Error:', error.message);
      }
    }
    // Node.js Environment (fs read — avoids JSON import attribute syntax,
    // which changed between Node versions: `assert` was removed in Node 22)
    else if (typeof process !== 'undefined') {
      try {
        const { readFile } = await import('node:fs/promises');
        const { fileURLToPath } = await import('node:url');
        const path = source || fileURLToPath(new URL('../../data/exceptions.json', import.meta.url));
        const data = JSON.parse(await readFile(path, 'utf8'));
        this.loadLibrary(data);
        this.dictionaryLoaded = true;
        if (this.debug) {
          console.log(`Georgian Hyphenation: dictionary loaded (${this.dictionary.size} words)`);
        }
      } catch (error) {
        console.warn('Georgian Hyphenation: local dictionary not found, using algorithm only');
      }
    }
  }

  /**
   * ამარცვლებს ერთ სიტყვას
   *
   * Leading/trailing non-Georgian characters (punctuation, digits) are
   * preserved around dictionary matches.
   */
  hyphenate(word) {
    const sanitizedWord = this._stripHyphens(word);
    if (!sanitizedWord) return '';

    // Split into leading punctuation / core word / trailing punctuation
    const match = sanitizedWord.match(/^([^ა-ჺ]*)([\s\S]*?)([^ა-ჺ]*)$/);
    const lead = match[1];
    const core = match[2];
    const trail = match[3];

    // Dictionary check (core word only, punctuation re-attached)
    if (core && this.dictionary.has(core)) {
      return lead + this.dictionary.get(core).replace(/-/g, this.hyphenChar) + trail;
    }

    // Algorithm fallback
    return this.applyAlgorithm(sanitizedWord);
  }

  /**
   * ალგორითმის გამოყენება
   */
  applyAlgorithm(word) {
    if (word.length < (this.leftMin + this.rightMin)) return word;

    const vowelIndices = [];
    for (let i = 0; i < word.length; i++) {
      if (this.vowels.includes(word[i])) vowelIndices.push(i);
    }

    if (vowelIndices.length < 2) return word;

    const insertPoints = [];
    const prefixEnd = this._prefixEnd(word);
    for (let i = 0; i < vowelIndices.length - 1; i++) {
      const v1 = vowelIndices[i];
      const v2 = vowelIndices[i + 1];
      const distance = v2 - v1 - 1;
      const betweenSubstring = word.substring(v1 + 1, v2);

      let candidatePos = -1;

      // Old Georgian writes the w of ქუე, ჩუენ, თუალ as უ after a consonant:
      // it opens the syllable with the vowel after it, so the two never part
      // (ქუე-ყა-ნა). Where უ is a vowel of its own (ალილუია) no break is lost
      // that would be wrong, only one that could have been made.
      if (distance === 0 && word[v1] === 'უ' && v1 > 0 && !this.vowels.includes(word[v1 - 1])) {
        continue;
      }

      if (v1 + 1 === prefixEnd) {
        candidatePos = prefixEnd;
      } else if (distance === 0 || distance === 1) {
        candidatePos = v1 + 1;
      } else {
        // Gemination check
        let doubleConsonantIndex = -1;
        for (let j = 0; j < betweenSubstring.length - 1; j++) {
          if (betweenSubstring[j] === betweenSubstring[j + 1]) {
            doubleConsonantIndex = j;
            break;
          }
        }

        if (doubleConsonantIndex !== -1) {
          candidatePos = v1 + 1 + doubleConsonantIndex + 1;
        } else {
          // Harmonic cluster check
          let breakIndex = -1;
          if (distance >= 2) {
            const lastTwo = betweenSubstring.substring(distance - 2, distance);
            if (this.harmonicClusters.has(lastTwo)) {
              breakIndex = distance - 2;
            }
          }
          candidatePos = (breakIndex !== -1) ? v1 + 1 + breakIndex : v1 + 2;
        }
      }

      // A harmonic cluster opens the next syllable whole (მა-ცხო-ვა-რი),
      // with a sonorant after it too (სი-ტყვა); before any other consonant
      // it closes this one (ოთხ-შა-ბა-თი)
      if (distance >= 2 && HARMONIC_PAIRS.has(word.slice(candidatePos - 1, candidatePos + 1))) {
        const opens = candidatePos + 1 === v2 || SONORANTS.includes(word[candidatePos + 1]);
        candidatePos += opens ? -1 : 1;
      }

      // Anti-orphan protection; never break adjacent to an existing
      // compound-word hyphen (it already acts as a break point)
      if (candidatePos >= this.leftMin && (word.length - candidatePos) >= this.rightMin &&
          word[candidatePos] !== '-' && word[candidatePos - 1] !== '-') {
        insertPoints.push(candidatePos);
      }
    }

    // A case ending or postposition after a consonant parts from its stem
    // (სახლ-ში, მადლ-თა, მის-თვის): its break replaces any the rules gave
    // the consonants it begins among
    const ending = word.match(ENDING);
    if (ending && !this.vowels.includes(ending[1])) {
      const join = ending.index + 1;
      if (join >= this.leftMin && word.length - join >= this.rightMin && word[join - 1] !== '-') {
        let start = join;
        let end = join;
        while (start > 0 && !this.vowels.includes(word[start - 1])) start--;
        while (end < word.length && !this.vowels.includes(word[end])) end++;
        const kept = insertPoints.filter(point => point < start || point > end);
        insertPoints.length = 0;
        insertPoints.push(...kept, join);
        insertPoints.sort((a, b) => a - b);
      }
    }

    let result = word.split('');
    for (let i = insertPoints.length - 1; i >= 0; i--) {
      result.splice(insertPoints[i], 0, this.hyphenChar);
    }
    return result.join('');
  }

  /**
   * Where a verbal prefix ends before two consonants or more, or -1
   * @param {string} word
   * @returns {number}
   */
  _prefixEnd(word) {
    if (NOT_PREFIXED.some(start => word.startsWith(start))) return -1;
    const isConsonant = letter => letter !== undefined && /[ა-ჺ]/.test(letter) && !this.vowels.includes(letter);
    // Only the longest prefix a word begins with counts: გადმოხედა never breaks after the გა- inside it
    const preverb = PREVERBS.find(p => word.startsWith(p));
    return preverb && isConsonant(word[preverb.length]) && isConsonant(word[preverb.length + 1]) ? preverb.length : -1;
  }

  /**
   * მარცვლების მიღება მასივის სახით
   */
  getSyllables(word) {
    return this.hyphenate(word).split(this.hyphenChar);
  }

  /**
   * მთელი ტექსტის დამარცვლა
   */
  hyphenateText(text) {
    if (!text) return '';
    const sanitizedText = this._stripHyphens(text);
    const parts = sanitizedText.split(/([ა-ჺ]+)/);

    return parts.map(part => {
      if (part.length >= 4 && /[ა-ჺ]/.test(part)) {
        return this.hyphenate(part);
      }
      return part;
    }).join('');
  }

  // ========================================
  // UTILITY FUNCTIONS
  // ========================================

  /**
   * Removes all hyphenation from text (public method)
   * @param {string} text - Text with hyphens to remove
   * @returns {string} Text without hyphens
   */
  unhyphenate(text) {
    return this._stripHyphens(text);
  }

  /**
   * Counts syllables in a word
   * @param {string} word - Word to count syllables
   * @returns {number} Number of syllables
   */
  countSyllables(word) {
    return this.getSyllables(word).length;
  }

  /**
   * Gets the number of hyphenation points in a word
   * @param {string} word - Word to analyze
   * @returns {number} Number of hyphenation points
   */
  getHyphenationPoints(word) {
    const hyphenated = this.hyphenate(word);
    let count = 0;
    for (const char of hyphenated) {
      if (char === this.hyphenChar) count++;
    }
    return count;
  }

  /**
   * Checks if text contains only Georgian characters
   * @param {string} text - Text to validate
   * @returns {boolean} True if only Georgian characters
   */
  isGeorgian(text) {
    if (!text) return false;
    return /^[ა-ჺ]+$/.test(text);
  }

  /**
   * Checks if a word can be hyphenated (meets minimum length)
   * @param {string} word - Word to check
   * @returns {boolean} True if word can be hyphenated
   */
  canHyphenate(word) {
    if (!word) return false;
    return word.length >= (this.leftMin + this.rightMin);
  }

  /**
   * Hyphenates multiple words at once
   * @param {string[]} words - Array of words to hyphenate
   * @returns {string[]} Array of hyphenated words
   */
  hyphenateWords(words) {
    return words.map(word => this.hyphenate(word));
  }

  /**
   * Hyphenates HTML content while preserving tags
   * Skips <script>, <style>, <code>, <pre> tags
   * @param {string} html - HTML content to hyphenate
   * @returns {string} Hyphenated HTML
   */
  hyphenateHTML(html) {
    if (!html) return '';

    // Tags to skip entirely
    const skipTags = ['script', 'style', 'code', 'pre', 'textarea'];
    const skipPattern = new RegExp(`<(${skipTags.join('|')})[^>]*>.*?</\\1>`, 'gis');

    // Store skipped content
    const skipped = [];
    let placeholder = html.replace(skipPattern, (match) => {
      skipped.push(match);
      return `___SKIP_${skipped.length - 1}___`;
    });

    // Split by tags to preserve HTML structure
    const parts = placeholder.split(/(<[^>]+>)/);

    const processed = parts.map(part => {
      // Skip HTML tags themselves
      if (part.startsWith('<')) {
        return part;
      }
      // Process text content
      return this.hyphenateText(part);
    });

    // Restore skipped content (function replacement so "$" sequences
    // in the original content are not treated as replacement patterns)
    let result = processed.join('');
    skipped.forEach((content, index) => {
      result = result.replace(`___SKIP_${index}___`, () => content);
    });

    return result;
  }

  /**
   * Sets the minimum characters before first hyphen
   * @param {number} value - Minimum left characters (default: 2)
   * @returns {GeorgianHyphenator} Returns this for method chaining
   */
  setLeftMin(value) {
    if (typeof value === 'number' && value >= 1) {
      this.leftMin = value;
    }
    return this;
  }

  /**
   * Sets the minimum characters after last hyphen
   * @param {number} value - Minimum right characters (default: 2)
   * @returns {GeorgianHyphenator} Returns this for method chaining
   */
  setRightMin(value) {
    if (typeof value === 'number' && value >= 1) {
      this.rightMin = value;
    }
    return this;
  }

  /**
   * Changes the hyphen character
   * @param {string} char - New hyphen character
   * @returns {GeorgianHyphenator} Returns this for method chaining
   */
  setHyphenChar(char) {
    if (typeof char === 'string' && char.length > 0) {
      this.hyphenChar = char;
    }
    return this;
  }

  /**
   * Enables or disables debug logging
   * @param {boolean} value - True to log dictionary loading details
   * @returns {GeorgianHyphenator} Returns this for method chaining
   */
  setDebug(value) {
    this.debug = !!value;
    return this;
  }

  /**
   * Adds a single hyphenation exception to dictionary
   * @param {string} word - Original word
   * @param {string} hyphenated - Hyphenated version (use '-' for breaks)
   * @returns {GeorgianHyphenator} Returns this for method chaining
   */
  addException(word, hyphenated) {
    if (word && hyphenated) {
      this.dictionary.set(word, hyphenated);
    }
    return this;
  }

  /**
   * Removes a hyphenation exception from dictionary
   * @param {string} word - Word to remove
   * @returns {boolean} True if word was removed
   */
  removeException(word) {
    return this.dictionary.delete(word);
  }

  /**
   * Exports the current dictionary as a plain object
   * @returns {Object} Dictionary as key-value pairs
   */
  exportDictionary() {
    return Object.fromEntries(this.dictionary);
  }

  /**
   * Gets the current dictionary size
   * @returns {number} Number of words in dictionary
   */
  getDictionarySize() {
    return this.dictionary.size;
  }

  /**
   * Adds a custom harmonic cluster
   * @param {string} cluster - Two-character cluster (e.g., 'ბრ')
   * @returns {GeorgianHyphenator} Returns this for method chaining
   */
  addHarmonicCluster(cluster) {
    if (typeof cluster === 'string' && cluster.length === 2) {
      this.harmonicClusters.add(cluster);
    }
    return this;
  }

  /**
   * Removes a harmonic cluster
   * @param {string} cluster - Cluster to remove
   * @returns {boolean} True if cluster was removed
   */
  removeHarmonicCluster(cluster) {
    return this.harmonicClusters.delete(cluster);
  }

  /**
   * Gets all harmonic clusters
   * @returns {string[]} Array of harmonic clusters
   */
  getHarmonicClusters() {
    return Array.from(this.harmonicClusters);
  }
}

// Browser Global (for <script> tag without type="module")
if (typeof window !== 'undefined') {
  window.GeorgianHyphenator = GeorgianHyphenator;
}
