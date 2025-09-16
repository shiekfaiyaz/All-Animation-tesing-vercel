 import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';

gsap.registerPlugin(ScrollTrigger);

let scene, camera, renderer, controls, mixer;
let scrollScene, scrollCamera, scrollRenderer, scrollMixer;
const clock = new THREE.Clock();
const scrollClock = new THREE.Clock();

/* ===== Loading Screen ===== */
const loadingScreen = document.getElementById("loading-screen");
const loadingText = document.getElementById("loading-text");

const manager = new THREE.LoadingManager(
  () => {
    //  Hide overlay when ALL assets are loaded
    gsap.to(loadingScreen, {
      autoAlpha: 0,
      duration: 0.8,
      onComplete: () => {
        // Start hero GLB animation only after load
        startHeroAnimation();
      }
    });
  },
  (url, itemsLoaded, itemsTotal) => {
    const progress = Math.floor((itemsLoaded / itemsTotal) * 100);
    loadingText.textContent = `${progress}%`;
  }
);

/* ===== Hero GLB Autoplay ===== */
function initGLB() {
  const container = document.getElementById('glb-container');
  scene = new THREE.Scene();

  camera = new THREE.PerspectiveCamera(60, container.clientWidth / container.clientHeight, 0.1, 1000);
  camera.position.set(0, 2, 5);

  renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.setPixelRatio(window.devicePixelRatio);
  container.appendChild(renderer.domElement);

  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.2;

  controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;

  new RGBELoader(manager).load('./public/textures/env.hdr', (texture) => {
    texture.mapping = THREE.EquirectangularReflectionMapping;
    scene.environment = texture;
    scene.background = new THREE.Color(0x000000);
  });

  window.addEventListener('resize', () => {
    camera.aspect = container.clientWidth / container.clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(container.clientWidth, container.clientHeight);
  });
}

function loadGLBModel() {
  const loader = new GLTFLoader(manager);
  const dracoLoader = new DRACOLoader();
  dracoLoader.setDecoderPath('https://unpkg.com/three@0.165.0/examples/jsm/libs/draco/');
  loader.setDRACOLoader(dracoLoader);

  loader.load('./public/Web_Model.glb', (gltf) => {
    const model = gltf.scene;
    model.position.set(1, -1, 0);
    model.scale.set(1.5, 1.5, 1.5);
    scene.add(model);

    if (gltf.animations.length > 0) {
      mixer = new THREE.AnimationMixer(model);
      gltf.animations.forEach((clip) => {
        const action = mixer.clipAction(clip);
        action.setLoop(THREE.LoopOnce);
        action.clampWhenFinished = true;
        action.paused = true; //  don’t start immediately
      });
    }
  });
}

function startHeroAnimation() {
  if (mixer) {
    mixer._actions.forEach((action) => {
      action.reset();
      action.paused = false;
      action.play();
    });
  }
}

function animateGLB() {
  requestAnimationFrame(animateGLB);
  const delta = clock.getDelta();
  if (mixer) mixer.update(delta);
  controls.update();
  renderer.render(scene, camera);
}

/* ===== MP4 Scroll Animation (SMOOTH) ===== */
const video = document.getElementById("hero-video");
video.pause();

gsap.to({}, {
  scrollTrigger: {
    trigger: ".hero-video-section",
    start: "top top",
    end: "bottom+=1000 top",
    scrub: 1, //  smooth scrub
    pin: true,
    onUpdate: (self) => {
      if (video.duration) {
        video.currentTime = self.progress * video.duration;
      }
    }
  }
});


 /* ===== GLB Scroll Animation ===== */
 
function initScrollGLB() {
  const container = document.getElementById('glb-scroll-container');
  scrollScene = new THREE.Scene();

  scrollCamera = new THREE.PerspectiveCamera(
    65, // wider view
    container.clientWidth / container.clientHeight,
    0.1,
    2000
  );
  scrollCamera.position.set(0, 6, 8); //  higher angle so all items visible
  scrollCamera.lookAt(0, 0, 0);

  scrollRenderer = new THREE.WebGLRenderer({ antialias: true });
  scrollRenderer.setSize(container.clientWidth, container.clientHeight);
  scrollRenderer.setPixelRatio(window.devicePixelRatio);
  container.appendChild(scrollRenderer.domElement);

  scrollRenderer.outputColorSpace = THREE.SRGBColorSpace;
  scrollRenderer.toneMapping = THREE.ACESFilmicToneMapping;
  scrollRenderer.toneMappingExposure = 1.2;

  // Controls for interactivity
  const scrollControls = new OrbitControls(scrollCamera, scrollRenderer.domElement);
  scrollControls.enableDamping = true;
  scrollControls.enablePan = false;     // disable panning
  scrollControls.minDistance = 4;       // zoom limits
  scrollControls.maxDistance = 15;
  scrollControls.maxPolarAngle = Math.PI / 2; // restrict below ground view

  // HDR Environment
  new RGBELoader(manager).load('./public/textures/env.hdr', (texture) => {
    texture.mapping = THREE.EquirectangularReflectionMapping;
    scrollScene.environment = texture;
    scrollScene.background = new THREE.Color(0x000000);
  });

  const loader = new GLTFLoader(manager);
  const dracoLoader = new DRACOLoader();
  dracoLoader.setDecoderPath('https://unpkg.com/three@0.165.0/examples/jsm/libs/draco/');
  loader.setDRACOLoader(dracoLoader);

  loader.load('./public/Scroll_Model.glb', (gltf) => {
    const model = gltf.scene;
    model.position.set(0, -0.5, 0);   //  center better
    model.scale.set(2, 2, 2);         //  adjust scale
    scrollScene.add(model);

    // Auto frame the model in view
    const box = new THREE.Box3().setFromObject(model);
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());

    model.position.sub(center); // recenter
    scrollControls.target.set(0, 0, 0);
    scrollControls.update();

    // Animate all clips on scroll
    if (gltf.animations.length > 0) {
      scrollMixer = new THREE.AnimationMixer(model);

      const actions = gltf.animations.map((clip) => {
        const action = scrollMixer.clipAction(clip);
        action.clampWhenFinished = true;
        action.play();
        return { clip, action };
      });

      let scrollObj = { t: 0 };
      gsap.to(scrollObj, {
        t: 1,
        ease: "none",
        scrollTrigger: {
          trigger: ".glb-scroll-section",
          start: "top top",
          end: "bottom+=2000 top",
          scrub: 1,
          pin: true,
        },
        onUpdate: () => {
          actions.forEach(({ clip, action }) => {
            action.paused = true;
            action.time = scrollObj.t * clip.duration;
          });
        },
      });
    }
  });

  window.addEventListener('resize', () => {
    scrollCamera.aspect = container.clientWidth / container.clientHeight;
    scrollCamera.updateProjectionMatrix();
    scrollRenderer.setSize(container.clientWidth, container.clientHeight);
  });

  // Animate loop
  function animate() {
    requestAnimationFrame(animate);
    const delta = clock.getDelta();
    if (scrollMixer) scrollMixer.update(delta);
    scrollControls.update();
    scrollRenderer.render(scrollScene, scrollCamera);
  }
  animate();
}



//  autoplay when visible & pause when out of view
  const videoAuto = document.getElementById("mp4-video");

window.addEventListener("load", () => {
  videoAuto.currentTime = 0;
  videoAuto.play().catch((err) => {
    console.warn("Autoplay blocked:", err);
  });
});

// When video ends, restart it
videoAuto.addEventListener("ended", () => {
  videoAuto.currentTime = 0;
  videoAuto.play();
});

 

 
/* ===== START ===== */
initGLB();
loadGLBModel();
animateGLB();

initScrollGLB();
 
