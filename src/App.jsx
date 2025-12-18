import { useEffect } from 'react';
import * as THREE from 'three';

function App() {
  useEffect(() => {
    // ===== SCENE SETUP =====
    // Create the Three.js scene, camera, and renderer
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x87ceeb); // Sky blue background
    scene.fog = new THREE.Fog(0x87ceeb, 100, 200); // Add fog for depth perception

    const camera = new THREE.PerspectiveCamera(
      75,
      window.innerWidth / window.innerHeight,
      0.1,
      1000
    );
    camera.position.set(0, 1.6, 0); // Position camera at eye level

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = true;
    document.body.appendChild(renderer.domElement);

    // ===== LIGHTING =====
    // Add ambient light for overall illumination
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.7);
    scene.add(ambientLight);

    // Add directional light (like sunlight) that casts shadows
    const directionalLight = new THREE.DirectionalLight(0xffffff, 0.6);
    directionalLight.position.set(50, 50, 50);
    directionalLight.castShadow = true;
    directionalLight.shadow.mapSize.width = 4096;
    directionalLight.shadow.mapSize.height = 4096;
    directionalLight.shadow.camera.left = -100;
    directionalLight.shadow.camera.right = 100;
    directionalLight.shadow.camera.top = 100;
    directionalLight.shadow.camera.bottom = -100;
    scene.add(directionalLight);

    // ===== GROUND PLANE =====
    // Create a large flat plane to act as the ground
    const groundGeometry = new THREE.PlaneGeometry(500, 500);
    const groundMaterial = new THREE.MeshLambertMaterial({ color: 0x228b22 }); // Forest green
    const ground = new THREE.Mesh(groundGeometry, groundMaterial);
    ground.rotation.x = -Math.PI / 2; // Rotate to be horizontal (XZ plane)
    ground.receiveShadow = true;
    scene.add(ground);

    // ===== ADD SOME VISUAL MARKERS (BOXES) TO THE SCENE =====
    // Create some boxes around the ground to help visualize movement
    const createBox = (x, z, color) => {
      const geometry = new THREE.BoxGeometry(2, 3, 2);
      const material = new THREE.MeshStandardMaterial({ color });
      const box = new THREE.Mesh(geometry, material);
      box.position.set(x, 1.5, z);
      box.castShadow = true;
      box.receiveShadow = true;
      return box;
    };

    // Add boxes at various positions
    scene.add(createBox(10, 0, 0xff6b6b));   // Red box
    scene.add(createBox(-10, 0, 0x4ecdc4));  // Teal box
    scene.add(createBox(0, 10, 0xffe66d));   // Yellow box
    scene.add(createBox(0, -10, 0x95e1d3));  // Mint box

    // ===== FIRST-PERSON CONTROLLER =====
    // Store the camera velocity for smooth movement
    const velocity = new THREE.Vector3();
    const direction = new THREE.Vector3();

    // Track which keys are pressed
    const keys = {};

    // Movement speed and sensitivity
    const MOVE_SPEED = 0.2;
    const MOUSE_SENSITIVITY = 0.002;
    const GRAVITY = 0.015; // Gravity acceleration downward
    const GROUND_LEVEL = 1.6; // Height at which the player stands on the ground (eye level)
    const JUMP_FORCE = 0.5; // Upward velocity when jumping

    // Store vertical velocity for jumping/falling
    let verticalVelocity = 0;
    let isGrounded = false; // Track if player is on the ground

    // Store mouse angles for rotation
    let pitch = 0; // Rotation around X axis (looking up/down)
    let yaw = 0;   // Rotation around Y axis (looking left/right)

    // ===== POINTER LOCK API =====
    // Lock mouse to the canvas when clicked
    const canvas = renderer.domElement;

    canvas.addEventListener('click', () => {
      canvas.requestPointerLock =
        canvas.requestPointerLock || canvas.mozRequestPointerLock;
      canvas.requestPointerLock();
    });

    // Handle mouse movement for camera rotation
    document.addEventListener('mousemove', (event) => {
      // Only rotate camera if pointer is locked
      if (document.pointerLockElement === canvas || document.mozPointerLockElement === canvas) {
        // Update rotation angles based on mouse movement
        yaw -= event.movementX * MOUSE_SENSITIVITY;
        pitch -= event.movementY * MOUSE_SENSITIVITY;

        // Clamp pitch to prevent flipping
        pitch = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, pitch));

        // Apply rotation to camera
        // First reset the euler angles
        camera.rotation.order = 'YXZ';
        camera.rotation.y = yaw;
        camera.rotation.x = pitch;
      }
    });

    // ===== KEYBOARD INPUT =====
    // Track which keys are pressed
    document.addEventListener('keydown', (event) => {
      keys[event.key.toLowerCase()] = true;

      // Handle spacebar for jumping
      if (event.code === 'Space' && isGrounded) {
        verticalVelocity = JUMP_FORCE; // Apply upward velocity
        isGrounded = false; // Player is no longer on the ground
        event.preventDefault(); // Prevent page scroll
      }
    });

    document.addEventListener('keyup', (event) => {
      keys[event.key.toLowerCase()] = false;
    });

    // ===== MOVEMENT CALCULATION =====
    // Calculate movement direction based on camera orientation and keys pressed
    const updateMovement = () => {
      // Reset horizontal velocity (x and z)
      velocity.set(0, 0, 0);

      // Get camera forward, right, and up vectors
      const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
      const right = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);

      // W key - move forward
      if (keys['w']) {
        velocity.addScaledVector(forward, MOVE_SPEED);
      }

      // S key - move backward
      if (keys['s']) {
        velocity.addScaledVector(forward, -MOVE_SPEED);
      }

      // D key - move right
      if (keys['d']) {
        velocity.addScaledVector(right, MOVE_SPEED);
      }

      // A key - move left
      if (keys['a']) {
        velocity.addScaledVector(right, -MOVE_SPEED);
      }

      // Update camera position with horizontal movement
      camera.position.add(velocity);

      // ===== GRAVITY & VERTICAL MOVEMENT =====
      // Apply gravity to vertical velocity
      verticalVelocity -= GRAVITY;

      // Update vertical position
      camera.position.y += verticalVelocity;

      // ===== COLLISION DETECTION =====
      // Check if player is on or below the ground plane
      if (camera.position.y <= GROUND_LEVEL) {
        // Player has hit the ground
        camera.position.y = GROUND_LEVEL;
        verticalVelocity = 0; // Stop falling
        isGrounded = true;
      } else {
        // Player is in the air
        isGrounded = false;
      }
    };

    // ===== ANIMATION LOOP =====
    function animate() {
      requestAnimationFrame(animate);

      // Update player movement
      updateMovement();

      // Render the scene
      renderer.render(scene, camera);
    }

    animate();

    // ===== DISPLAY INSTRUCTIONS =====
    // Create a simple UI to show controls
    const instructionsDiv = document.createElement('div');
    instructionsDiv.style.position = 'absolute';
    instructionsDiv.style.top = '20px';
    instructionsDiv.style.left = '20px';
    instructionsDiv.style.color = 'white';
    instructionsDiv.style.backgroundColor = 'rgba(0, 0, 0, 0.7)';
    instructionsDiv.style.padding = '15px';
    instructionsDiv.style.borderRadius = '8px';
    instructionsDiv.style.fontFamily = 'Arial, sans-serif';
    instructionsDiv.style.fontSize = 'clamp(12px, 2vw, 14px)'; // Responsive font size
    instructionsDiv.style.zIndex = '100';
    instructionsDiv.style.maxWidth = 'min(90vw, 300px)'; // Responsive width for mobile
    instructionsDiv.innerHTML = `
      <strong>First-Person Controls:</strong><br>
      🖱️ Click to lock mouse<br>
      ⬆️ WASD - Move around<br>
      🖱️ Mouse - Look around<br>
      ⬇️ Gravity enabled - you fall to the ground!<br>
      <strong style="color: #ffff00;">SPACE - Jump</strong>
    `;
    document.body.appendChild(instructionsDiv);

    // ===== HANDLE WINDOW RESIZE =====
    const handleWindowResize = () => {
      const width = window.innerWidth;
      const height = window.innerHeight;

      camera.aspect = width / height;
      camera.updateProjectionMatrix();

      renderer.setSize(width, height);
      renderer.setPixelRatio(window.devicePixelRatio); // Handle high DPI screens
    };

    window.addEventListener('resize', handleWindowResize);

    // ===== MOBILE TOUCH CONTROLS =====
    let touchStartX = 0;
    let touchStartY = 0;
    let touchStartTime = 0;

    document.addEventListener('touchstart', (event) => {
      if (event.touches.length === 1) {
        touchStartX = event.touches[0].clientX;
        touchStartY = event.touches[0].clientY;
        touchStartTime = Date.now();
      }
    });

    document.addEventListener('touchmove', (event) => {
      if (event.touches.length === 1) {
        const touchX = event.touches[0].clientX;
        const touchY = event.touches[0].clientY;

        // Calculate touch movement delta
        const deltaX = touchX - touchStartX;
        const deltaY = touchY - touchStartY;

        // Update camera rotation (simulating mouse look)
        yaw -= deltaX * MOUSE_SENSITIVITY * 0.5; // Reduce sensitivity for touch
        pitch -= deltaY * MOUSE_SENSITIVITY * 0.5;

        // Clamp pitch to prevent flipping
        pitch = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, pitch));

        // Apply rotation to camera
        camera.rotation.order = 'YXZ';
        camera.rotation.y = yaw;
        camera.rotation.x = pitch;

        // Update touch start for continuous movement
        touchStartX = touchX;
        touchStartY = touchY;
      }
    });

    // Mobile button controls - create on-screen buttons
    const createMobileControls = () => {
      const controlsContainer = document.createElement('div');
      controlsContainer.style.position = 'fixed';
      controlsContainer.style.bottom = '20px';
      controlsContainer.style.right = '20px';
      controlsContainer.style.display = window.innerWidth > 768 ? 'none' : 'flex';
      controlsContainer.style.flexDirection = 'column';
      controlsContainer.style.gap = '10px';
      controlsContainer.style.zIndex = '99';

      const buttonStyle = {
        width: '50px',
        height: '50px',
        backgroundColor: 'rgba(0, 0, 0, 0.7)',
        color: 'white',
        border: 'none',
        borderRadius: '8px',
        fontSize: '20px',
        cursor: 'pointer',
        userSelect: 'none',
        touchAction: 'none',
        transition: 'background-color 0.2s',
      };

      const jumpBtn = document.createElement('button');
      jumpBtn.textContent = '🚀';
      Object.assign(jumpBtn.style, buttonStyle);
      jumpBtn.addEventListener('touchstart', (e) => {
        e.preventDefault();
        if (isGrounded) {
          verticalVelocity = JUMP_FORCE;
          isGrounded = false;
        }
        jumpBtn.style.backgroundColor = 'rgba(255, 255, 0, 0.8)';
      });
      jumpBtn.addEventListener('touchend', () => {
        jumpBtn.style.backgroundColor = 'rgba(0, 0, 0, 0.7)';
      });
      jumpBtn.addEventListener('mouseover', () => {
        jumpBtn.style.backgroundColor = 'rgba(100, 100, 100, 0.9)';
      });
      jumpBtn.addEventListener('mouseout', () => {
        jumpBtn.style.backgroundColor = 'rgba(0, 0, 0, 0.7)';
      });

      controlsContainer.appendChild(jumpBtn);
      document.body.appendChild(controlsContainer);

      // Update visibility on resize
      window.addEventListener('resize', () => {
        controlsContainer.style.display = window.innerWidth > 768 ? 'none' : 'flex';
      });
    };

    createMobileControls();

    // ===== CLEANUP =====
    return () => {
      window.removeEventListener('resize', handleWindowResize);
      document.body.removeChild(renderer.domElement);
      document.body.removeChild(instructionsDiv);
      const controlsContainer = document.querySelector('div[style*="bottom: 20px"]');
      if (controlsContainer) {
        document.body.removeChild(controlsContainer);
      }
      renderer.dispose();
    };
  }, []);

  return null;
}

export default App;