import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GUI } from 'three/addons/libs/lil-gui.module.min.js';

const anchoredParticles = [];

// Default values for the settings panel
const params = {
    gravity: 9.8,
    damping: 0.99,
    iterations: 15,
    timeStep: 1 / 18,
    curlRadius: 1.5,
    curly: true,
    curlTurns: 2,
    strandThickness: 0.02,
    strands: 80,
    particles: 20,
    segmentLength: 1,
    sphere: false,
    sphereX: -5,
    sphereY: 0,
    sphereZ: 0,
    sphereRadius: 3,
};

var dt = params.timeStep;
class HairSimulation {
    constructor(numParticles, restLength, gravity, damping, constraintIterations, root, sphere) {
        this.numParticles = numParticles;
        this.restLength = restLength;
        this.gravity = gravity;
        this.damping = damping;
        this.constraintIterations = constraintIterations;
        this.root = root;
        this.pos = [];
        this.pos1 = [];
        this.vel = [];
        this.d = [];
        this.invMass = [];
        this.tmpVec3 = new THREE.Vector3();
        this.p = new THREE.Vector3();
        this.isP = false;
        this.anchored = false;
        this.radius = 3;
        this.collide = false;
        this.collisionMargin = 0.02;
        this.sphere = sphere;
        this.cA = new THREE.Vector3();
        this.cB = new THREE.Vector3();
        this.cD = new THREE.Vector3();
        this.initParticles();
    }

    initParticles() {
        for (let i = 0; i < this.numParticles; i++) {
            const position = new THREE.Vector3(this.root.x, this.root.y - i * this.restLength, this.root.z);
            this.pos.push(position.clone());
            this.pos1.push(position.clone());
            this.vel.push(new THREE.Vector3());
            this.d.push(new THREE.Vector3());
            this.invMass.push(1.0); // Default inverse mass
        }
        
        this.invMass[0] = 0.0; // Root particle is fixed
    }

    FTL(index) {
        const leader = this.pos1[index - 1];
        const follower = this.pos1[index];
        let dist = 1;

        dist = leader.distanceTo(follower);

        const diff = dist - this.restLength;
        const direction = this.tmpVec3.copy(leader).sub(follower).normalize();
        const adjustment = direction.multiplyScalar(diff * 0.5);
        this.d[index].copy(adjustment);
        this.pos1[index].add(adjustment);
        this.pos1[index - 1].sub(adjustment);
    }

    solveConstraints() {
        for (let i = 1; i < this.numParticles; i++) {
            this.FTL(i);
        }
        this.pos1[0].copy(this.pos[0]);
        if(this.grabId>0.0, this.isP == true){
            this.pos1[this.grabId].copy(this.p);
            if(isAdown){
                anchoredParticles.push([this.grabId,this.p.clone()])
                isAdown = false;
                this.anchored = true;
            }
        }
        if(anchoredParticles.length > 0){
            for(let i=0 ; i < anchoredParticles.length; i++){
                this.pos1[anchoredParticles[i][0]].copy(anchoredParticles[i][1]);
                this.invMass[anchoredParticles[i][0]] = 0.0;
            }
        }
     
    }
    
    startGrab(pos) {
        this.p.set(pos.x, pos.y, pos.z);
        this.isP = true;
        let minD2 = Infinity;
        this.grabId = -1;

        for (let i = 0; i < this.numParticles; i++) {
            if (!this.pos[i]) {
                continue;
            }
            let d2 = this.p.distanceToSquared(this.pos[i]);
            if (d2 < minD2) {
                minD2 = d2;
                this.grabId = i;
            }
        }
    
        if (this.grabId >= 0) {
            this.invMass[this.grabId] = 0.0;
            this.pos1[this.grabId].copy(this.p);
            this.vel[this.grabId].set(0, 0, 0);

        } else {
            console.log("Error: No particle grabbed.");
        }
    }
    

    moveGrabbed(pos, vel) {
        if (this.grabId >= 0) {
            this.p.set(pos.x, pos.y, pos.z);
            this.pos1[this.grabId].copy(this.p);
            this.vel[this.grabId].copy(vel);
        }

        
    }

    endGrab() {
        if (this.grabId >= 0) {
            this.invMass[this.grabId] = 1.0;
            this.pos[this.grabId].copy(this.pos1[this.grabId]);
        }
        this.grabId = -1;
        this.isP = false;
    }

    collisionDetection() {
        const center = this.sphere.position;
        const minDist = this.radius + this.collisionMargin;
        const a = this.cA, b = this.cB, d = this.cD;

        for (let i = 0; i < this.numParticles - 1; i++) {
            a.copy(this.pos1[i]).sub(center);
            b.copy(this.pos1[i + 1]).sub(center);
            d.copy(b).sub(a);

            // Closest point on the segment to the sphere centre
            const lenSq = d.lengthSq();
            let t = lenSq > 1e-12 ? -a.dot(d) / lenSq : 0;
            t = Math.min(Math.max(t, 0), 1);
            a.addScaledVector(d, t);

            const dist = a.length();
            if (dist < minDist) {
                if (dist > 1e-6) a.divideScalar(dist); else a.set(0, 1, 0);
                const push = minDist - dist;
                if (i > 0) this.pos1[i].addScaledVector(a, push); // the root never moves
                this.pos1[i + 1].addScaledVector(a, push);
            }
        }
    }

    integrate(dt) {
        for (let i = 1; i < this.numParticles; i++) {
            if (this.invMass[i] == 0.0) {
                this.pos[i].copy(this.pos1[i]);
            }

            const dp = this.tmpVec3.copy(this.pos1[i]).sub(this.pos[i]);
            this.vel[i].copy(dp.multiplyScalar((1 / dt) * this.damping));
            this.pos[i].copy(this.pos1[i]);
        }
    }

    applyExternalForces(dt) {
        for (let i = 1; i < this.numParticles; i++) {
            if (this.invMass[i] == 0.0) continue;

            this.vel[i].add(this.gravity.clone().multiplyScalar(dt));
            this.pos1[i].add(this.vel[i].clone().multiplyScalar(dt));
        }
    }

    simulationStep(dt) {
        this.applyExternalForces(dt);
        for (let i = 0; i < this.constraintIterations; i++) {
            this.solveConstraints();
            if (this.collide) this.collisionDetection();
        }
        this.integrate(dt);
    }

    getPositions() {
        return this.pos1;
    }
}

class Hair {
    constructor(numStrands, sphere) {
        this.numStrands = numStrands;
        this.hairSims = [];
        this.hairs = [];
        this.meshes = []; // Store the meshes
        this.materials = [];
        this.sphere = sphere;
        this.curve = new THREE.CatmullRomCurve3([new THREE.Vector3( -10, 0, 10 ),
        new THREE.Vector3( -5, 5, 5 )]);

        this.radius = 1.5;
        this.turns = 2;
        this.tubeRadius = 0.02;
        this.curly = true;

    }

    initStrand(scene, p) {
        let cx = 0;
        let cz = 0;
        let radius = 0.2;

        for (let i = 0; i < this.numStrands; i++) {
            let angle = Math.random() * Math.PI * 2;
            let distance = Math.random() * radius * 3;

            let x = cx + distance * Math.cos(angle);
            let z = cz + distance * Math.sin(angle);

            const root = new THREE.Vector3(x, 10, z);
            const hairSim = new HairSimulation(p.particles, p.segmentLength, new THREE.Vector3(0, -p.gravity, 0), p.damping, p.iterations, root, this.sphere);
            this.hairSims.push(hairSim);

            const color = new THREE.Color(0xffffff);
            color.setHex(Math.random() * 0xffffff);
            const material = new THREE.MeshPhongMaterial({ color: color });
            this.materials.push(material);
            const tubeMesh = Hair.createTube(hairSim.getPositions(), material, this.tubeRadius);
            tubeMesh.castShadow = true;
            tubeMesh.userData = hairSim; // Set userData for raycaster
            scene.add(tubeMesh);
            this.meshes.push(tubeMesh); // Store the mesh
        }
    }

    updateStrand() {
        for (const hairSim of this.hairSims) {
            hairSim.simulationStep(dt);
        }
    }

    updateTube() {
        for (let i = 0; i < this.hairSims.length; i++) {
            const hairSim = this.hairSims[i];
            const positions = hairSim.getPositions();
            this.updateTubeGeometry(this.meshes[i], positions);
        }
    }

    SpiralStrand(positions) {
        let _n = new THREE.Vector3(0, 1, 0), _v3 = new THREE.Vector3(), _s = new THREE.Vector3();
    
        for(let i = 0; i < positions.length; i++){
            let ratio = i / (positions.length - 1); 
            let angle = this.turns * Math.PI * 2 * ratio;
            _v3.copy(positions[i]);
            _v3.add(_s.setFromCylindricalCoords(this.radius, angle, ratio));
            positions[i].lerp(_v3, ratio);
        }
    
        return positions;
    }

    

    updateTubeGeometry(mesh, positions) {
        this.curve.points = positions;
        if (this.curly) {
            this.curve.points = this.SpiralStrand(this.curve.getPoints(20));
        }
        const tubeGeo = new THREE.TubeGeometry(this.curve, 40, this.tubeRadius, 40, false);
        // Update the mesh geometry
        mesh.geometry.dispose(); // Dispose the old geometry
        mesh.geometry = tubeGeo;
    }

    // Push the live settings into the existing strands
    applyParams(p) {
        this.radius = p.curlRadius;
        this.turns = p.curlTurns;
        this.tubeRadius = p.strandThickness;
        this.curly = p.curly;
        for (const hairSim of this.hairSims) {
            hairSim.gravity.set(0, -p.gravity, 0);
            hairSim.damping = p.damping;
            hairSim.constraintIterations = p.iterations;
            hairSim.collide = p.sphere;
            hairSim.radius = p.sphereRadius;
            hairSim.collisionMargin = p.strandThickness;
        }
    }

    // Remove every strand from the scene so they can be rebuilt
    dispose(scene) {
        for (const mesh of this.meshes) {
            scene.remove(mesh);
            mesh.geometry.dispose();
        }
        for (const material of this.materials) {
            material.dispose();
        }
        this.hairSims = [];
        this.meshes = [];
        this.materials = [];
        anchoredParticles.length = 0;
    }

    unpinAll() {
        anchoredParticles.length = 0;
        for (const hairSim of this.hairSims) {
            hairSim.anchored = false;
            for (let i = 1; i < hairSim.numParticles; i++) {
                if (i !== hairSim.grabId) hairSim.invMass[i] = 1.0;
            }
        }
    }

    getMaterials() {
        return this.materials;
    }

    static createTube(positions, material, tubeRadius) {
        const curve = new THREE.CatmullRomCurve3(positions);
        const tubeGeo = new THREE.TubeGeometry(curve, 40, tubeRadius, 40, false);
        const mesh = new THREE.Mesh(tubeGeo, material);
        return mesh;
    }
}


class Grabber {
    constructor() {
        this.raycaster = new THREE.Raycaster();
        this.raycaster.params.Line.threshold = 0.1; 
        this.physicsObject = null;
        this.nearbyObjects = [];
        this.distance = 0.0;
        this.prevPos = new THREE.Vector3();
        this.vel = new THREE.Vector3();
        this.time = 0.0;
        this.scopeWidth = 10;
        this.scopeHeight = 10;
        this.proximityRange = 5.0; // Define a proximity range to detect nearby objects

    }

    increaseTime(dt) {
        this.time += dt;
    }

    updateRaycaster(x, y) {
        var rect = renderer.domElement.getBoundingClientRect();
        this.mousePos = new THREE.Vector2();
        this.mousePos.x = ((x - rect.left) / rect.width) * 2 - 1;
        this.mousePos.y = -((y - rect.top) / rect.height) * 2 + 1;
        this.raycaster.setFromCamera(this.mousePos, camera);
    }

    findNearbyObjects(target) {
        this.nearbyObjects = [];
        for (const child of scene.children) {
            if (child.userData && child.userData instanceof HairSimulation) {
                const hairSim = child.userData;
                for (let i = 0; i < hairSim.numParticles; i++) {
                    if (hairSim.pos[i].distanceTo(target) < this.proximityRange) {
                        this.nearbyObjects.push(hairSim);
                        break;
                    }
                }
            }
        }
    }

    start(x, y) {
        this.physicsObject = null;
        this.updateRaycaster(x, y);
        var intersects = this.raycaster.intersectObjects(hair.meshes);
        if (intersects.length > 0) {
        
            var obj = intersects[0].object.userData;
            
            if (obj) {
                this.physicsObject = obj;
                this.distance = intersects[0].distance;
                var pos = this.raycaster.ray.origin.clone();
                pos.addScaledVector(this.raycaster.ray.direction, this.distance);
                if(this.physicsObject instanceof HairSimulation){
                    this.physicsObject.startGrab(pos);
                    this.findNearbyObjects(pos);
    
                    for (const nearbyObject of this.nearbyObjects) {
                        if (nearbyObject instanceof HairSimulation) {
                            nearbyObject.startGrab(pos);
                        }
                    }   
                
                    this.prevPos.copy(pos);
                    this.vel.set(0.0, 0.0, 0.0);
                    this.time = 0.0;

                }
                
            }
        }

    }

    move(x, y) {
        if (this.physicsObject && this.physicsObject instanceof HairSimulation) {
            this.updateRaycaster(x, y);
            const pos = this.raycaster.ray.origin.clone().addScaledVector(this.raycaster.ray.direction, this.distance);
            this.vel.copy(pos).sub(this.prevPos).multiplyScalar(1 / this.time);

  
            this.physicsObject.moveGrabbed(pos, this.vel);
            for (const nearbyObject of this.nearbyObjects) {
                nearbyObject.moveGrabbed(pos, this.vel);
            }
            this.prevPos.copy(pos);
            this.time = 0.0;
            
            
        
        }
    }

    end() {
        if(this.physicsObject && this.physicsObject instanceof HairSimulation){

            this.physicsObject.endGrab(this.prevPos, this.vel);
            for (const nearbyObject of this.nearbyObjects) {
                nearbyObject.endGrab(this.prevPos, this.vel);
            }
            this.physicsObject = null;
            
        }
    }
}

function onPointer(evt) {
    // Only the canvas starts a grab; moves and releases only matter during one
    if (evt.type === "pointerdown" && evt.target !== renderer.domElement) return;
    if (evt.type !== "pointerdown" && !mouseDown) return;
    evt.preventDefault();
    if (evt.type === "pointerdown") {
        grabber.start(evt.clientX, evt.clientY);
        mouseDown = true;
        
        if (grabber.physicsObject) {
            
            controls.saveState();
            controls.enabled = false;
        }
    } else if (evt.type === "pointermove" && mouseDown) {
        grabber.move(evt.clientX, evt.clientY);
   
    } else if (evt.type === "pointerup") {
        if (grabber.physicsObject) {
            grabber.end();
            controls.reset();
        }
        mouseDown = false;
        controls.enabled = true;
    }
}

function onKeyUp( evt ) {

    switch ( evt.keyCode ) {

        case 16: isAdown = true; break;

    }

}

// Create scene
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);

const dirLight = new THREE.DirectionalLight(0xffffff, 1);
dirLight.position.set(0, 3, 0);
dirLight.castShadow = true;
dirLight.shadow.bias = -0.01;
dirLight.shadow.mapSize.width = 2048;
dirLight.shadow.mapSize.height = 2048;
dirLight.shadow.camera.near = -10;
dirLight.shadow.camera.far = 100;
dirLight.shadow.camera.top = 30;
dirLight.shadow.camera.right = 30;
dirLight.shadow.camera.bottom = -30;
dirLight.shadow.camera.left = -30;
scene.add(dirLight);

// Create renderer
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
document.body.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);

camera.position.set(0, 10, 20);
controls.update();
scene.add( new THREE.AmbientLight( 0x505050 ) );
scene.fog = new THREE.Fog( 0x000000, 0, 200 );

const spotLight = new THREE.SpotLight( 0xffffff, 500 );
spotLight.position.set( 0, 10, 15 );
spotLight.angle = 1;
spotLight.penumbra = 1;
spotLight.decay = 2;
spotLight.distance = 0;
spotLight.shadow.mapSize.width = 1023;
spotLight.shadow.mapSize.height = 1023;
spotLight.shadow.camera.near = 1;
spotLight.shadow.camera.far = 10;
spotLight.shadow.focus = 1;
scene.add( spotLight );

const geometry = new THREE.SphereGeometry( 3, 48, 32 ); 
const material = new THREE.MeshPhongMaterial( { color: 0xD3D3D3, shininess: 30, specular: 0x505050 } ); 
const sphere = new THREE.Mesh( geometry, material );
sphere.castShadow = true; 
sphere.translateX(-5);
scene.add( sphere );

const planeGeo = new THREE.PlaneGeometry(1500,500);
const planeMaterial = new THREE.MeshPhongMaterial( { color: 0x808080, shininess: 150, side: THREE.DoubleSide} ); 
const plane = new THREE.Mesh( planeGeo, planeMaterial );
plane.castShadow = true; 
plane.receiveShadow = true;
plane.translateY(-30);
plane.rotateX(1.5707963267948967);
scene.add( plane );

const hair = new Hair(params.strands, sphere);
hair.initStrand(scene, params);
hair.applyParams(params);
// The spotlight keeps its default target (the origin), so showing the sphere does not change the lighting

let mouseDown = false;
let isAdown = false;
const grabber = new Grabber();
window.addEventListener("pointerdown", onPointer, false);
window.addEventListener("pointermove", onPointer, false);
window.addEventListener("pointerup", onPointer, false);
window.addEventListener( "keyup", onKeyUp );

// Settings panel
function applySphere() {
    sphere.visible = params.sphere;
    sphere.position.set(params.sphereX, params.sphereY, params.sphereZ);
    sphere.scale.setScalar(params.sphereRadius / 3);
}

function rebuildHair() {
    grabber.physicsObject = null;
    grabber.nearbyObjects = [];
    hair.dispose(scene);
    hair.numStrands = params.strands;
    hair.initStrand(scene, params);
    hair.applyParams(params);
}

const applyLive = () => hair.applyParams(params);
const applySphereAndHair = () => { applySphere(); applyLive(); };
const gui = new GUI({ title: 'Hair settings' });

const shapeFolder = gui.addFolder('Shape');
const curlToggle = shapeFolder.add(params, 'curly').name('Curly hair');
const curlRadiusCtrl = shapeFolder.add(params, 'curlRadius', 0, 4, 0.05).name('Curl radius').onChange(applyLive);
const curlTurnsCtrl = shapeFolder.add(params, 'curlTurns', 0, 8, 0.1).name('Curl turns').onChange(applyLive);
curlToggle.onChange((on) => {
    curlRadiusCtrl.enable(on);
    curlTurnsCtrl.enable(on);
    applyLive();
});
shapeFolder.add(params, 'strandThickness', 0.005, 0.2, 0.005).name('Strand thickness').onChange(applyLive);

// The hair collides with the sphere while it is shown
const sphereFolder = gui.addFolder('Sphere collider');
sphereFolder.add(params, 'sphere').name('Show sphere').onChange(applySphereAndHair);
sphereFolder.add(params, 'sphereX', -15, 15, 0.1).name('Position X').onChange(applySphereAndHair);
sphereFolder.add(params, 'sphereY', -25, 15, 0.1).name('Position Y').onChange(applySphereAndHair);
sphereFolder.add(params, 'sphereZ', -10, 10, 0.1).name('Position Z').onChange(applySphereAndHair);
sphereFolder.add(params, 'sphereRadius', 1, 8, 0.1).name('Radius').onChange(applySphereAndHair);

const physicsFolder = gui.addFolder('Physics');
physicsFolder.add(params, 'gravity', 0, 30, 0.1).name('Gravity').onChange(applyLive);
physicsFolder.add(params, 'damping', 0.8, 1, 0.001).name('Damping').onChange(applyLive);
physicsFolder.add(params, 'iterations', 1, 40, 1).name('Constraint iterations').onChange(applyLive);
physicsFolder.add(params, 'timeStep', 0.01, 0.1, 0.001).name('Time step').onChange((v) => { dt = v; });

// These change the structure of the hair, so the strands are rebuilt when you let go of the slider
const strandsFolder = gui.addFolder('Strands (rebuilds hair)');
strandsFolder.add(params, 'strands', 1, 150, 1).name('Strand count').onFinishChange(rebuildHair);
strandsFolder.add(params, 'particles', 3, 60, 1).name('Particles per strand').onFinishChange(rebuildHair);
strandsFolder.add(params, 'segmentLength', 0.2, 2, 0.05).name('Segment length').onFinishChange(rebuildHair);
strandsFolder.close();

const actions = {
    resetHair: rebuildHair,
    unpinAll: () => hair.unpinAll(),
    defaults: () => gui.reset(),
};
gui.add(actions, 'resetHair').name('Reset hair');
gui.add(actions, 'unpinAll').name('Unpin all');
gui.add(actions, 'defaults').name('Restore defaults');

applySphere();
if (window.innerWidth < 600) gui.close();

function animate() {
    hair.updateStrand();
    hair.updateTube(scene);
    grabber.increaseTime(dt);
    controls.update();
    requestAnimationFrame(animate);
    renderer.render(scene, camera);
}

animate();