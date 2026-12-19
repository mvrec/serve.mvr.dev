const HERO_FALLBACK_RELEASES = [
    {
        title: "Chennaya",
        artist: "Anaswar Djz & Dittuu, MANKA OY, Jzil",
        link: "https://www.mixviberecords.com/2026/02/chennaya-anaswar-djz-dittuu-manka-oy-jzil.html",
        postLink: "https://www.mixviberecords.com/2026/02/chennaya-anaswar-djz-dittuu-manka-oy-jzil.html",
        cover: "https://i.scdn.co/image/ab67616d0000b273b2803721b63281b3bace5f85",
        catno: "MVR-088",
        releaseDate: "14-02-2026",
        genre: "Hip-Hop / Rap"
    },
    {
        title: "Low End",
        artist: "Neo Maantra, Fallenchest & DJ SAINT",
        link: "https://artists.mixviberecords.com/2022/11/fallenchest.html",
        postLink: "https://artists.mixviberecords.com/2022/11/fallenchest.html",
        cover: "https://i.scdn.co/image/ab67616d0000b273ff0940458d5e86b9e85a98f9",
        catno: "MVR-074",
        releaseDate: "18-11-2022",
        genre: "Bass House"
    },
    {
        title: "Padhama",
        artist: "Ashik MZ",
        link: "https://www.mixviberecords.com",
        postLink: "https://www.mixviberecords.com",
        cover: "https://i.scdn.co/image/ab67616d0000b2735878263fca8e1abf0e3fe8d6",
        catno: "MVR-062",
        releaseDate: "05-08-2025",
        genre: "Electronic"
    }
];

const maxRPosts = 5;

function parseReleaseEntry(entry) {
    var postName = (entry && entry.title && entry.title.$t) ? entry.title.$t.trim() : "Untitled Release";
    var sepMatch = postName.match(/\s[-–]\s/);
    var trackName = sepMatch ? postName.slice(0, sepMatch.index).trim() : postName;
    var artistName = sepMatch ? postName.slice(sepMatch.index + sepMatch[0].length).trim() : "Mix Vibe Records";
    var content = (entry && entry.content && entry.content.$t) ? entry.content.$t : "";
    var normalizedContent = content.replace(/\\\//g, "/");
    var postLink = "#";

    if (entry && Array.isArray(entry.link)) {
        for (var u = 0; u < entry.link.length; u++) {
            if (entry.link[u].rel === "alternate" && entry.link[u].href) {
                postLink = entry.link[u].href;
                break;
            }
        }
    }

    var spotifyUrl = "";
    var spotifyMatch = normalizedContent.match(/https?:\/\/open\.spotify\.com\/(?:track|album|playlist|artist)\/[A-Za-z0-9]+/i);
    if (spotifyMatch) {
        spotifyUrl = spotifyMatch[0];
    } else {
        var albumIdMatch = normalizedContent.match(/"sptfyalbumid"\s*:\s*"([A-Za-z0-9]+)"/i);
        var trackIdMatch = normalizedContent.match(/"sptfytrackid"\s*:\s*"([A-Za-z0-9]+)"/i);
        if (albumIdMatch) {
            spotifyUrl = "https://open.spotify.com/album/" + albumIdMatch[1];
        } else if (trackIdMatch) {
            spotifyUrl = "https://open.spotify.com/track/" + trackIdMatch[1];
        }
    }

    var appleMatch = normalizedContent.match(/https?:\/\/music\.apple\.com\/[^\s"'<>]+/i);
    var youtubeMatch = normalizedContent.match(/https?:\/\/(?:music\.youtube\.com|youtu\.be|(?:www\.)?youtube\.com)\/[^\s"'<>]+/i);
    var beatportMatch = normalizedContent.match(/https?:\/\/(?:www\.)?beatport\.com\/[^\s"'<>]+/i);
    var appleUrl = appleMatch ? appleMatch[0] : "";
    var youtubeUrl = youtubeMatch ? youtubeMatch[0] : "";
    var beatportUrl = beatportMatch ? beatportMatch[0] : "";

    var thumbnailUrl = "";
    if (entry && entry.media$thumbnail && entry.media$thumbnail.url) {
        thumbnailUrl = entry.media$thumbnail.url
            .replace(/\/s\d+(-[^/]+)?\//, "/s1600/")
            .replace(/=s\d+[^&"']*/, "=s1600");
    }
    if (!thumbnailUrl) {
        var imgSrcMatch = normalizedContent.match(/<img[^>]+src=["']([^"']+)["']/i);
        thumbnailUrl = imgSrcMatch
            ? imgSrcMatch[1]
            : "https://cdn.jsdelivr.net/gh/mvrec/files.mvr.dev@master/img/mvr-track-cvr.webp";
    }

    var catnoMatch = normalizedContent.match(/"catno"\s*:\s*"([^"]+)"/i);
    var releaseDateMatch = normalizedContent.match(/"releaseDate"\s*:\s*"([^"]+)"/i);
    var subgenreMatch = normalizedContent.match(/"subgenre"\s*:\s*"([^"]+)"/i);
    var genreMatch = normalizedContent.match(/"genre"\s*:\s*"([^"]+)"/i);

    var fallbackDate = "";
    if (entry && entry.published && entry.published.$t) {
        var pubDate = new Date(entry.published.$t);
        if (!isNaN(pubDate.getTime())) {
            fallbackDate = String(pubDate.getDate()).padStart(2, "0") + "-" +
                String(pubDate.getMonth() + 1).padStart(2, "0") + "-" +
                pubDate.getFullYear();
        }
    }

    return {
        title: trackName,
        artist: artistName,
        link: safeUrl(postLink),
        postLink: safeUrl(postLink),
        spotifyUrl: safeUrl(spotifyUrl),
        appleUrl: safeUrl(appleUrl),
        youtubeUrl: safeUrl(youtubeUrl),
        beatportUrl: safeUrl(beatportUrl),
        cover: safeUrl(thumbnailUrl),
        catno: catnoMatch ? catnoMatch[1].trim() : "MVR-CAT",
        releaseDate: releaseDateMatch ? releaseDateMatch[1].trim() : (fallbackDate || "2026"),
        genre: (subgenreMatch && subgenreMatch[1].trim()) || (genreMatch && genreMatch[1].trim()) || "Electronic"
    };
}

function buildPlatformIconsMarkup(release, extraClass, animated) {
    var fallbackLink = safeUrl(release.postLink || release.link);
    var spotifyHref = escapeHtml(safeUrl(release.spotifyUrl && release.spotifyUrl !== "#" ? release.spotifyUrl : release.link));
    var appleHref = escapeHtml(safeUrl(release.appleUrl && release.appleUrl !== "#" ? release.appleUrl : fallbackLink));
    var youtubeHref = escapeHtml(safeUrl(release.youtubeUrl && release.youtubeUrl !== "#" ? release.youtubeUrl : fallbackLink));
    var containerClass = extraClass || "mt-5 justify-center";
    var animAttrs = animated === false ? "" : ' data-animation="fadeInUp" data-delay="350ms"';
    var beatportMarkup = "";
    if (release.beatportUrl && release.beatportUrl !== "#") {
        beatportMarkup =
            '<a href="' + escapeHtml(safeUrl(release.beatportUrl)) + '" target="_blank" rel="noopener noreferrer" aria-label="Listen on Beatport" class="herov3-pf-bp group text-gray-400 hover:text-brand-500 transition duration-150">' +
            '<div class="w-7 h-7 rounded-lg bg-[#02FFB5]/20 border border-[#02FFB5]/15 flex items-center justify-center shrink-0 transition-shadow duration-300 group-hover:shadow-[inset_0_0_12px_#02FFB566]">' +
            '<svg class="w-[24px] h-[24px] text-[#02FFB5]" viewBox="0 0 1036 1200" fill="currentColor" xmlns="http://www.w3.org/2000/svg">' +
            '<path d="M817.7,763.3c0,120-95.8,217-217,217c-120,0-215.8-94.6-215.8-217c0-57.6,21.8-108.5,56.4-146.7L294.6,763.3l-77-77l165.5-163.7c22.4-22.4,33.9-51.5,33.9-83.6V233.6h108.5V439c0,63-22.4,116.4-66.1,160l-4.9,4.8c38.2-35.2,90.3-56.4,146.1-56.4C723.8,547.5,817.7,645.1,817.7,763.3z M719.5,763.3c0-64.3-53.3-116.4-118.8-116.4c-66.1,0-117.6,54.6-117.6,116.4c0,63.6,52.1,117.6,117.6,117.6C668.6,880.9,719.5,825.8,719.5,763.3z"></path>' +
            '</svg></div></a>';
    }

    return (
        '<div class="herov3-platform-icons flex flex-wrap gap-3 ' + containerClass + '"' + animAttrs + '>' +
        '<a href="' + spotifyHref + '" target="_blank" rel="noopener noreferrer" aria-label="Listen on Spotify" class="group text-gray-400 hover:text-brand-500 transition duration-150">' +
        '<div class="w-7 h-7 rounded-lg bg-[#1DB954]/20 border border-[#1DB954]/15 flex items-center justify-center shrink-0 transition-shadow duration-300 group-hover:shadow-[inset_0_0_12px_#1DB95466]">' +
        '<svg class="w-[15px] h-[15px] text-[#1DB954]" fill="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" fill-rule="evenodd" clip-rule="evenodd">' +
        '<path d="M19.098 10.638c-3.868-2.297-10.248-2.508-13.941-1.387-.593.18-1.22-.155-1.399-.748-.18-.593.154-1.22.748-1.4 4.239-1.287 11.285-1.038 15.738 1.605.533.317.708 1.005.392 1.538-.316.533-1.005.709-1.538.392zm-.126 3.403c-.272.44-.847.578-1.287.308-3.225-1.982-8.142-2.557-11.958-1.399-.494.15-1.017-.129-1.167-.623-.149-.495.13-1.016.624-1.167 4.358-1.322 9.776-.682 13.48 1.595.44.27.578.847.308 1.286zm-1.469 3.267c-.215.354-.676.465-1.028.249-2.818-1.722-6.365-2.111-10.542-1.157-.402.092-.803-.16-.895-.562-.092-.403.159-.804.562-.896 4.571-1.045 8.492-.595 11.655 1.338.353.215.464.676.248 1.028zm-5.503-17.308c-6.627 0-12 5.373-12 12 0 6.628 5.373 12 12 12 6.628 0 12-5.372 12-12 0-6.627-5.372-12-12-12z"></path>' +
        '</svg></div></a>' +
        '<a href="' + appleHref + '" target="_blank" rel="noopener noreferrer" aria-label="Listen on Apple Music" class="group text-gray-400 hover:text-brand-500 transition duration-150">' +
        '<div class="w-7 h-7 rounded-lg bg-[#FA243C]/20 border border-[#FA243C]/15 flex items-center justify-center shrink-0 transition-shadow duration-300 group-hover:shadow-[inset_0_0_12px_#FA243C66]">' +
        '<svg class="w-[15px] h-[15px] text-[#FA243C]" xmlns="http://www.w3.org/2000/svg" viewBox="132 96 377 450" fill="currentColor">' +
        '<path d="M447.1 332.7C446.9 296 463.5 268.3 497.1 247.9C478.3 221 449.9 206.2 412.4 203.3C376.9 200.5 338.1 224 323.9 224C308.9 224 274.5 204.3 247.5 204.3C191.7 205.2 132.4 248.8 132.4 337.5C132.4 363.7 137.2 390.8 146.8 418.7C159.6 455.4 205.8 545.4 254 543.9C279.2 543.3 297 526 329.8 526C361.6 526 378.1 543.9 406.2 543.9C454.8 543.2 496.6 461.4 508.8 424.6C443.6 393.9 447.1 334.6 447.1 332.7zM390.5 168.5C417.8 136.1 415.3 106.6 414.5 96C390.4 97.4 362.5 112.4 346.6 130.9C329.1 150.7 318.8 175.2 321 202.8C347.1 204.8 370.9 191.4 390.5 168.5z"></path>' +
        '</svg></div></a>' +
        '<a href="' + youtubeHref + '" target="_blank" rel="noopener noreferrer" aria-label="Listen on YouTube" class="herov3-pf-yt group text-gray-400 hover:text-brand-500 transition duration-150">' +
        '<div class="w-7 h-7 rounded-lg bg-[#FF0000]/20 border border-[#FF0000]/15 flex items-center justify-center shrink-0 transition-shadow duration-300 group-hover:shadow-[inset_0_0_12px_#FF000066]">' +
        '<svg class="w-[16px] h-[16px] text-[#FF0000]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg">' +
        '<path d="M2.5 17a24.12 24.12 0 0 1 0-10 2 2 0 0 1 1.4-1.4 49.56 49.56 0 0 1 16.2 0A2 2 0 0 1 21.5 7a24.12 24.12 0 0 1 0 10 2 2 0 0 1-1.4 1.4 49.55 49.55 0 0 1-16.2 0A2 2 0 0 1 2.5 17"></path>' +
        '<path d="m10 15 5-3-5-3z"></path>' +
        '</svg></div></a>' +
        beatportMarkup +
        '</div>'
    );
}

function buildHeroSlideMarkup(release, index) {
    var headingTag = index === 0 ? "h1" : "h2";
    var title = escapeHtml(release.title);
    var artist = escapeHtml(release.artist);
    var link = escapeHtml(safeUrl(release.postLink || release.link));
    var cover = escapeHtml(safeUrl(release.cover));

    return (
        '<div class="herov3__slide text-center lg:text-left max-w-2xl mx-auto lg:mx-0 px-2 lg:px-0"' +
        ' data-cover="' + cover + '"' +
        ' data-title="' + title + '"' +
        ' data-artist="' + artist + '"' +
        ' data-link="' + link + '">' +
        '<div class="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-white/5 bg-white/5 mb-6 backdrop-blur-md">' +
        '<span class="w-2 h-2 rounded-full bg-brand-neon animate-pulse"></span>' +
        '<span class="text-xs uppercase font-ZSSE tracking-widest text-gray-300">Latest Release</span>' +
        '</div>' +
        '<' + headingTag + ' class="herov3-release-title text-4xl md:text-6xl xl:text-7xl font-NPH font-bold tracking-tighter mb-4 bg-clip-text text-transparent bg-linear-to-br from-white via-white to-white/50" data-animation="fadeInUp" data-delay="100ms">' +
        title +
        '</' + headingTag + '>' +
        '<p class="herov3-release-artist text-base md:text-xl text-brand-neon font-ZSE font-medium mb-8 tracking-wide" data-animation="fadeInUp" data-delay="200ms">' +
        artist +
        '</p>' +
        '<div class="flex items-center justify-center lg:justify-start gap-4 mb-2" data-animation="fadeInUp" data-delay="300ms">' +
        '<a href="' + link + '" class="herov3-view-release-btn group inline-flex items-center gap-3 rounded-full font-ZSSE bg-brand-neon text-black py-1.5 pl-5 pr-1.5 text-sm font-semibold hover:shadow-[0_0_40px_rgba(201,244,1,0.5)] transition-all duration-300 transform hover:-translate-y-1">' +
        '<span>View Release</span>' +
        '<span class="w-8 h-8 rounded-full bg-black text-white flex items-center justify-center shrink-0">' +
        DIAGONAL_ARROW_SVG +
        '</span>' +
        '</a>' +
        '</div>' +
        buildPlatformIconsMarkup(release, "mt-5 md:mt-8 justify-center lg:justify-start", true) +
        '</div>'
    );
}

function renderHeroReleases(releases) {
    if (!Array.isArray(releases) || releases.length === 0) return;
    window.__heroReleasesData = releases;

    var heroContainer = document.getElementById("herov3");
    var bgContainer = document.getElementById("herov3-bg-container");
    var $ = window.jQuery;
    var wasOwlLoaded = Boolean($ && heroContainer && $(heroContainer).hasClass("owl-loaded"));

    if (wasOwlLoaded) {
        $(heroContainer).off(".herov3").trigger("destroy.owl.carousel");
        $(heroContainer).removeClass("owl-loaded owl-drag owl-grab owl-hidden");
    }

    if (heroContainer) {
        heroContainer.innerHTML = releases.map(function (rel, idx) {
            return buildHeroSlideMarkup(rel, idx);
        }).join("");
    }

    if (bgContainer) {
        bgContainer.innerHTML = releases.map(function (rel, idx) {
            var activeClass = idx === 0 ? " active" : "";
            var cover = escapeHtml(safeUrl(rel.cover));
            return '<div id="herov3-bg-layer-' + (idx + 1) + '" class="herov3-bg-layer' + activeClass + ' absolute inset-0 w-full h-full bg-cover bg-center" style="background-image: url(\'' + cover + '\');"></div>';
        }).join("");
    }

    if (wasOwlLoaded && typeof window.initHeroV3Carousel === "function") {
        window.initHeroV3Carousel();
    }
    if (typeof window.refreshHero3DBoxSlides === "function") {
        window.refreshHero3DBoxSlides();
    }
}

function heroReleases(e) {
    var entries = (e && e.feed && Array.isArray(e.feed.entry)) ? e.feed.entry : [];
    if (!entries.length) return [];
    var numPosts = Math.min(entries.length, maxRPosts);
    var parsedReleases = [];
    for (var n = 0; n < numPosts; n++) {
        parsedReleases.push(parseReleaseEntry(entries[n]));
    }
    if (parsedReleases.length > 0) {
        window.__heroReleasesLoaded = true;
        renderHeroReleases(parsedReleases);
    }
    return parsedReleases;
}