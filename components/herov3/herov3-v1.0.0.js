(function () {
    function onReady(fn) {
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', fn);
        } else {
            fn();
        }
    }

    onReady(() => {
        if (typeof THREE === 'undefined') return;

        function createCircleTexture() {
            const canvas = document.createElement('canvas');
            canvas.width = 64;
            canvas.height = 64;
            const ctx = canvas.getContext('2d');
            const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
            gradient.addColorStop(0, 'rgba(255,255,255,1)');
            gradient.addColorStop(1, 'rgba(255,255,255,0)');
            ctx.fillStyle = gradient;
            ctx.beginPath();
            ctx.arc(32, 32, 30, 0, Math.PI * 2);
            ctx.fill();
            return new THREE.CanvasTexture(canvas);
        }

        const particleSprite = createCircleTexture();

        // 1. Ambient Hero Background Space Particles
        const heroPContainer = document.getElementById('herov3-canvas-particles');
        if (heroPContainer) {
            const bgScene = new THREE.Scene();
            bgScene.fog = new THREE.FogExp2(0x050505, 0.002);

            const bgCamera = new THREE.PerspectiveCamera(75, window.innerWidth / Math.max(heroPContainer.clientHeight, 1), 0.1, 1000);
            bgCamera.position.set(0, 10, 50);

            const bgRenderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
            bgRenderer.setSize(window.innerWidth, heroPContainer.clientHeight);
            bgRenderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
            heroPContainer.appendChild(bgRenderer.domElement);

            const bgGeo = new THREE.BufferGeometry();
            const bgCount = 600;
            const bgPos = new Float32Array(bgCount * 3);
            for (let i = 0; i < bgCount * 3; i++) {
                bgPos[i] = (Math.random() - 0.5) * 150;
            }
            bgGeo.setAttribute('position', new THREE.BufferAttribute(bgPos, 3));
            const bgMat = new THREE.PointsMaterial({
                size: 0.5,
                map: particleSprite,
                transparent: true,
                opacity: 0.9,
                color: 0xc9f500,
                blending: THREE.AdditiveBlending,
                depthWrite: false
            });
            const bgPoints = new THREE.Points(bgGeo, bgMat);
            bgScene.add(bgPoints);

            let mouseX = 0;
            let mouseY = 0;
            document.addEventListener('mousemove', (event) => {
                mouseX = event.clientX - window.innerWidth / 2;
                mouseY = event.clientY - window.innerHeight / 2;
            });

            const bgClock = new THREE.Clock();
            const animateBg = () => {
                requestAnimationFrame(animateBg);
                const elapsed = bgClock.getElapsedTime();
                bgPoints.rotation.y = elapsed * 0.04;
                bgPoints.rotation.x = elapsed * 0.015;

                const scrollAngle = window.scrollY * 0.002;
                const targetX = Math.sin(scrollAngle) * 50 + (mouseX * 0.04);
                const targetZ = Math.cos(scrollAngle) * 50;
                bgCamera.position.x += (targetX - bgCamera.position.x) * 0.05;
                bgCamera.position.y += (-mouseY * 0.04 + 10 - bgCamera.position.y) * 0.05;
                bgCamera.position.z += (targetZ - bgCamera.position.z) * 0.05;
                bgCamera.lookAt(bgScene.position);

                bgRenderer.render(bgScene, bgCamera);
            };
            animateBg();

            window.addEventListener('resize', () => {
                const h = Math.max(heroPContainer.clientHeight, 1);
                bgCamera.aspect = window.innerWidth / h;
                bgCamera.updateProjectionMatrix();
                bgRenderer.setSize(window.innerWidth, h);
            });
        }

        // 2. Centered Hero 3D Space Behind Title: Auto-Rotating 3D Album Product Box
        const boxContainer = document.getElementById('herov3-3d-box-canvas');
        if (boxContainer) {
            const scene = new THREE.Scene();

            const getBoxViewport = () => ({
                width: Math.max(boxContainer.clientWidth, 1),
                height: Math.max(boxContainer.clientHeight, 1)
            });

            const initialSize = getBoxViewport();
            const camera = new THREE.PerspectiveCamera(42, initialSize.width / initialSize.height, 0.1, 100);
            const updateCameraDistance = (w, h) => {
                const aspect = w / h;
                const isDesktop = window.innerWidth >= 1024;
                const dist = isDesktop
                    ? (aspect < 0.85 ? 7.2 : (aspect < 1.2 ? 6.2 : 5.8))
                    : (aspect < 0.7 ? 7.6 : 6.6);
                camera.position.set(0, 0.2, dist);
                camera.lookAt(0, 0, 0);
            };
            updateCameraDistance(initialSize.width, initialSize.height);

            const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
            renderer.setSize(initialSize.width, initialSize.height);
            renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
            if (typeof THREE.sRGBEncoding !== 'undefined') {
                renderer.outputEncoding = THREE.sRGBEncoding;
            }
            boxContainer.appendChild(renderer.domElement);

            const pmremGenerator = typeof THREE.PMREMGenerator === 'function'
                ? new THREE.PMREMGenerator(renderer)
                : null;
            if (pmremGenerator && typeof pmremGenerator.compileEquirectangularShader === 'function') {
                pmremGenerator.compileEquirectangularShader();
            }
            const envMapCache = new Map();

            // Lighting for crisp 3D depth on the album product box
            scene.add(new THREE.AmbientLight(0xffffff, 0.85));

            const keyLight = new THREE.DirectionalLight(0xffffff, 0.95);
            keyLight.position.set(4, 6, 5);
            scene.add(keyLight);

            const neonRimLight = new THREE.PointLight(0xc9f500, 1.4, 18);
            neonRimLight.position.set(-4, 2, -2);
            scene.add(neonRimLight);

            const bottomGlowLight = new THREE.PointLight(0xc9f500, 0.85, 12);
            bottomGlowLight.position.set(0, -3.0, 2.5);
            scene.add(bottomGlowLight);

            // Fallback branded canvas texture if cover image cannot be loaded via CORS
            function createFallbackCoverTexture(title) {
                const canvas = document.createElement('canvas');
                canvas.width = 512;
                canvas.height = 512;
                const ctx = canvas.getContext('2d');
                ctx.fillStyle = '#0d0d0d';
                ctx.fillRect(0, 0, 512, 512);

                ctx.strokeStyle = '#c9f500';
                ctx.lineWidth = 10;
                ctx.strokeRect(20, 20, 472, 472);

                ctx.fillStyle = '#c9f500';
                ctx.font = 'bold 34px sans-serif';
                ctx.textAlign = 'center';
                ctx.fillText('MIX VIBE RECORDS', 256, 225);

                ctx.fillStyle = '#ffffff';
                ctx.font = 'bold 28px sans-serif';
                ctx.fillText((title || 'LATEST RELEASE').slice(0, 22), 256, 285);

                const tex = new THREE.CanvasTexture(canvas);
                if (typeof THREE.sRGBEncoding !== 'undefined') {
                    tex.encoding = THREE.sRGBEncoding;
                }
                return tex;
            }

            // 3D Album Product Box (centered behind hero title section)
            const boxGroup = new THREE.Group();
            boxGroup.position.set(0, 0, 0);
            scene.add(boxGroup);

            let isDesktopBoxSize = window.innerWidth >= 1024;
            const createBoxGeometry = (desktop) => desktop
                ? new THREE.BoxGeometry(2.5, 2.5, 0.1)
                : new THREE.BoxGeometry(1.9, 1.9, 0.1);
            const boxGeo = createBoxGeometry(isDesktopBoxSize);
            const coverFaceMaterial = new THREE.MeshStandardMaterial({
                color: 0xffffff,
                roughness: 0.2,
                metalness: 0.18,
                envMapIntensity: 0.50
            });
            const spineMaterial = new THREE.MeshStandardMaterial({
                color: 0x0e0e0e,
                roughness: 0.22,
                metalness: 0.82,
                envMapIntensity: 1.4
            });
            // BoxGeometry face order: +x (right), -x (left spine), +y (top), -y (bottom), +z (front), -z (back)
            const boxMaterials = [
                spineMaterial,
                spineMaterial,
                spineMaterial,
                spineMaterial,
                coverFaceMaterial,
                coverFaceMaterial
            ];
            const boxMesh = new THREE.Mesh(boxGeo, boxMaterials);
            boxGroup.add(boxMesh);

            // Collect release slides (non-cloned) & cache textures
            const textureLoader = new THREE.TextureLoader();
            textureLoader.setCrossOrigin('anonymous');
            const textureCache = new Map();

            function getSlidesData() {
                const nonCloned = document.querySelectorAll('#herov3 .owl-item:not(.cloned) .herov3__slide');
                const sourceSlides = nonCloned.length ? nonCloned : document.querySelectorAll('#herov3 .herov3__slide');
                return Array.from(sourceSlides).map((el) => ({
                    cover: el.getAttribute('data-cover') || '',
                    title: el.getAttribute('data-title') || 'Latest Release'
                }));
            }

            function applyEnvironmentFromTexture(cacheKey, tex) {
                if (!pmremGenerator || !tex) return;
                let envTex = envMapCache.get(cacheKey);
                if (!envTex) {
                    try {
                        const envRT = pmremGenerator.fromEquirectangular(tex);
                        envTex = envRT.texture;
                        envMapCache.set(cacheKey, envTex);
                    } catch (err) {
                        return;
                    }
                }
                scene.environment = envTex;
                coverFaceMaterial.needsUpdate = true;
                spineMaterial.needsUpdate = true;
            }

            function activateArtworkTexture(cacheKey, tex) {
                coverFaceMaterial.map = tex;
                coverFaceMaterial.needsUpdate = true;
                applyEnvironmentFromTexture(cacheKey, tex);
            }

            function loadAndCacheCoverTexture(url, title, onReady) {
                if (textureCache.has(url)) {
                    onReady(textureCache.get(url));
                    return;
                }
                textureLoader.load(
                    url,
                    (tex) => {
                        if (typeof THREE.sRGBEncoding !== 'undefined') {
                            tex.encoding = THREE.sRGBEncoding;
                        }
                        tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
                        textureCache.set(url, tex);
                        onReady(tex);
                    },
                    undefined,
                    () => {
                        const fallback = createFallbackCoverTexture(title);
                        textureCache.set(url, fallback);
                        onReady(fallback);
                    }
                );
            }

            function applyCoverTexture(url, title) {
                if (!url) {
                    const fallbackKey = 'fallback:' + (title || '');
                    let fallback = textureCache.get(fallbackKey);
                    if (!fallback) {
                        fallback = createFallbackCoverTexture(title);
                        textureCache.set(fallbackKey, fallback);
                    }
                    activateArtworkTexture(fallbackKey, fallback);
                    return;
                }
                loadAndCacheCoverTexture(url, title, (tex) => {
                    const activeSlide = activeSlideIndex >= 0 ? slidesData[activeSlideIndex] : null;
                    if (!activeSlide || activeSlide.cover === url) {
                        activateArtworkTexture(url, tex);
                    }
                });
            }

            let slidesData = getSlidesData();
            let activeSlideIndex = -1;
            let spinBoost = 0;
            let scalePop = 1;

            function setActiveReleaseBox(index, triggerPulse) {
                if (!slidesData.length) slidesData = getSlidesData();
                if (!slidesData.length) return;
                const normalized = ((index % slidesData.length) + slidesData.length) % slidesData.length;
                if (normalized === activeSlideIndex) return;
                activeSlideIndex = normalized;
                const slide = slidesData[normalized];
                applyCoverTexture(slide.cover, slide.title);
                if (triggerPulse) {
                    spinBoost = Math.PI * 0.75;
                    scalePop = 1.09;
                }
            }

            // Preload all slide cover textures and display slide 0
            function preloadAndDisplaySlides() {
                slidesData = getSlidesData();
                activeSlideIndex = -1;
                slidesData.forEach((slide) => {
                    if (slide.cover && !textureCache.has(slide.cover)) {
                        loadAndCacheCoverTexture(slide.cover, slide.title, (tex) => {
                            const activeSlide = activeSlideIndex >= 0 ? slidesData[activeSlideIndex] : null;
                            if (activeSlide && activeSlide.cover === slide.cover) {
                                activateArtworkTexture(slide.cover, tex);
                            }
                        });
                    }
                });
                setActiveReleaseBox(0, false);
            }

            window.refreshHero3DBoxSlides = preloadAndDisplaySlides;
            if (!window.__heroReleasesLoaded && typeof renderHeroReleases === 'function' && typeof HERO_FALLBACK_RELEASES !== 'undefined') {
                renderHeroReleases(HERO_FALLBACK_RELEASES);
            }
            preloadAndDisplaySlides();

            // Initialize Owl Carousel on .herov3 and sync 3D box with slide changes
            window.initHeroV3Carousel = function () {
                if (!window.jQuery) return;
                const $ = window.jQuery;
                const $herov3 = $('.herov3');
                const $heroBgContainer = $('#herov3-bg-container');
                if (!$herov3.length || !$.fn.owlCarousel || $herov3.hasClass('owl-loaded')) return;

                const getSlideIndex = (eventIndex) => {
                    const owl = $herov3.data('owl.carousel');
                    if (owl && typeof owl.relative === 'function' && typeof eventIndex === 'number') {
                        return owl.relative(eventIndex);
                    }
                    if (typeof eventIndex === 'number') {
                        const count = $herov3.find('.owl-item:not(.cloned) .herov3__slide').length || 1;
                        return eventIndex % count;
                    }
                    const $activeItem = $herov3.find('.owl-item.active');
                    const $allItems = $herov3.find('.owl-item:not(.cloned)');
                    const idx = $allItems.index($activeItem);
                    return idx >= 0 ? idx : 0;
                };

                const switchHeroBg = (index) => {
                    const relIndex = getSlideIndex(index);
                    const $layers = $heroBgContainer.find('.herov3-bg-layer');
                    if ($layers.length > 0) {
                        $layers.removeClass('active').eq(relIndex % $layers.length).addClass('active');
                    }
                };

                $heroBgContainer.find('.herov3-bg-layer').each(function () {
                    const style = $(this).attr('style') || '';
                    const match = style.match(/url\(['"]?([^'"]+)['"]?\)/);
                    if (match && match[1]) {
                        const img = new Image();
                        img.src = match[1];
                    }
                });

                $herov3.owlCarousel({
                    mouseDrag: true,
                    touchDrag: true,
                    dots: true,
                    loop: true,
                    autoplay: true,
                    autoplayTimeout: 6500,
                    autoplayHoverPause: false,
                    smartSpeed: 700,
                    animateIn: 'fadeIn',
                    animateOut: 'fadeOut',
                    autoHeight: false,
                    items: 1,
                    margin: 0,
                    nav: false,
                    responsive: {
                        0: { items: 1 },
                        576: { items: 1 },
                        768: { items: 1 },
                        1200: { items: 1 }
                    }
                });

                $herov3.find('.owl-item.active [data-animation]').each(function () {
                    const animName = $(this).data('animation');
                    $(this).addClass('animated ' + animName).css('opacity', '1');
                });

                $herov3.on('translate.owl.carousel.herov3', (e) => {
                    if (e.item && typeof e.item.index !== 'undefined') {
                        switchHeroBg(e.item.index);
                        setActiveReleaseBox(getSlideIndex(e.item.index), true);
                    }
                    $herov3.find('[data-animation]').each(function () {
                        const animName = $(this).data('animation');
                        $(this).removeClass('animated ' + animName).css('opacity', '0');
                    });
                });

                $herov3.on('changed.owl.carousel.herov3', (e) => {
                    if (e.property && e.property.name === 'position' && typeof e.property.value !== 'undefined') {
                        switchHeroBg(e.property.value);
                        setActiveReleaseBox(getSlideIndex(e.property.value), true);
                    }
                });

                $herov3.on('translated.owl.carousel.herov3', (e) => {
                    if (e.item && typeof e.item.index !== 'undefined') {
                        switchHeroBg(e.item.index);
                        setActiveReleaseBox(getSlideIndex(e.item.index), true);
                    } else {
                        switchHeroBg();
                    }
                    $herov3.find('.owl-item.active [data-animation]').each(function () {
                        const animName = $(this).data('animation');
                        $(this).addClass('animated ' + animName).css('opacity', '1');
                    });
                });

                $herov3.find('[data-delay]').each(function () {
                    $(this).css('animation-delay', $(this).data('delay'));
                });

                $herov3.find('[data-duration]').each(function () {
                    $(this).css('animation-duration', $(this).data('duration'));
                });
            };

            window.initHeroV3Carousel();

            // Subtle mouse parallax tilt on the Hero section without blocking title clicks
            const heroSection = document.getElementById('herov3-section');
            let hoverTiltX = 0;
            let hoverTiltY = 0;

            if (heroSection) {
                heroSection.addEventListener('pointermove', (e) => {
                    const rect = heroSection.getBoundingClientRect();
                    const nx = ((e.clientX - rect.left) / Math.max(rect.width, 1)) * 2 - 1;
                    const ny = ((e.clientY - rect.top) / Math.max(rect.height, 1)) * 2 - 1;
                    hoverTiltY = nx * 0.25;
                    hoverTiltX = ny * 0.14;
                });
                heroSection.addEventListener('pointerleave', () => {
                    hoverTiltX = 0;
                    hoverTiltY = 0;
                });
            }

            const clock = new THREE.Clock();
            let autoYaw = 0.4;

            const animateBox = () => {
                requestAnimationFrame(animateBox);
                const delta = Math.min(clock.getDelta(), 0.05);
                const elapsed = clock.elapsedTime;

                autoYaw += delta * 0.55;

                if (spinBoost > 0.001) {
                    const step = spinBoost * Math.min(1, delta * 6);
                    autoYaw += step;
                    spinBoost -= step;
                } else {
                    spinBoost = 0;
                }

                scalePop += (1 - scalePop) * Math.min(1, delta * 7);
                boxGroup.scale.setScalar(scalePop);

                boxGroup.rotation.y = autoYaw + hoverTiltY;
                boxGroup.rotation.x += ((0.1 + Math.sin(elapsed * 0.7) * 0.08 + hoverTiltX) - boxGroup.rotation.x) * 0.08;
                boxGroup.rotation.z = Math.cos(elapsed * 0.5) * 0.03;
                boxGroup.position.y = Math.sin(elapsed * 1.4) * 0.12;

                renderer.render(scene, camera);
            };
            animateBox();

            const syncBoxViewport = () => {
                const nextDesktop = window.innerWidth >= 1024;
                if (nextDesktop !== isDesktopBoxSize) {
                    isDesktopBoxSize = nextDesktop;
                    const oldGeo = boxMesh.geometry;
                    boxMesh.geometry = createBoxGeometry(nextDesktop);
                    if (oldGeo && typeof oldGeo.dispose === 'function') {
                        oldGeo.dispose();
                    }
                }
                const { width, height } = getBoxViewport();
                camera.aspect = width / height;
                updateCameraDistance(width, height);
                camera.updateProjectionMatrix();
                renderer.setSize(width, height);
            };

            window.addEventListener('resize', syncBoxViewport);
            if (typeof ResizeObserver === 'function') {
                new ResizeObserver(syncBoxViewport).observe(boxContainer);
            }
        }
    });
})();