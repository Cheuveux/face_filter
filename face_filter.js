let faceMesh;
let video;
let faces = [];
let useFrontCamera = true;
let camButton;
let glitchShift = 0;
const canva_width = 640;
const canva_height = 480;

const WARP = {
    nez:    { r: 0.13,  i:  6  },
    joueG:  { r: 0.25,  i:  4 },  
    joueD:  { r: 0.25,  i:  4 },
    front:  { r: 0.28,  i:  35 },
    menton: { r: 0.25,  i:  35 },  // rayon augmenté
    oeilG:  { r: 0.12,  i:  20 },  // petit rayon, juste sur l'œil
    oeilD:  { r: 0.12,  i:  20 },
    boucheG:  { r: 0.12,  i:  20 },  // petit rayon, juste sur l'œil
    boucheD:  { r: 0.12,  i:  20 },
}
// SET-UP

function setup()
{
	createCanvas(canva_width, canva_height);
	setupCameraAndModel();

	camButton = createButton("Switch Camera: FRONT");
	camButton.position(16, 16);
	camButton.style("padding", "8px 12px");
	camButton.style("border", "none");
	camButton.style("border-radius", "8px");
	camButton.style("background", "#ffffffcc");
	camButton.style("cursor", "pointer");
	camButton.mousePressed(toggleCamera);

	pixelDensity(1);
}

function setupCameraAndModel()
{
	faces = [];

	if (faceMesh && typeof faceMesh.detectStop === "function") {
		try {
			faceMesh.detectStop();
		} catch (e) {
			console.warn("detectStop failed", e);
		}
	}

	if (video && video.elt && video.elt.srcObject) {
		let tracks = video.elt.srcObject.getTracks();
		for (let track of tracks) {
			track.stop();
		}
	}

	if (video && typeof video.remove === "function") {
		video.remove();
	}

	video = createCapture({
		video: {
			facingMode: useFrontCamera ? "user" : { ideal: "environment" }
		},
		audio: false
	});
	video.size(canva_width, canva_height);
	video.hide();

	// chargement du modele faceMesh de ml5
	faceMesh = ml5.faceMesh(video, modelReady);
}

function toggleCamera()
{
	useFrontCamera = !useFrontCamera;
	if (camButton) {
		camButton.html(useFrontCamera ? "Switch Camera: FRONT" : "Switch Camera: BACK");
	}
	setupCameraAndModel();
}

function modelReady()
{
	console.log("Modele pret");
	faceMesh.detectStart(video, gotFaces);
}

function gotFaces(results)
{
	faces = results;
}

function toDisplayX(rawX)
{
	return useFrontCamera ? (width - rawX) : rawX;
}

function toVideoSampleX(displayX)
{
	return useFrontCamera ? (width - 1 - displayX) : displayX;
}

function radialWarp(px, py, cx, cy, rayon, intensite)
{
    let dx = px - cx;
    let dy = py - cy;
    let d  = sqrt(dx * dx + dy * dy); // distance au centre

    // Si hors du rayon → pas d'effet
    if (d > rayon || d < 0.5)
        return { x: 0, y: 0 };

    // Falloff quadratique : fort au centre, zéro au bord
    let force = (1.0 - d / rayon);
    force = force * force;

    // Direction = vecteur normalisé * force * intensité
    return {
        x: (dx / d) * force * intensite,
        y: (dy / d) * force * intensite
    };
}

function draw()
{
	let keypoints;
	let special;
	let output;
	let face;
	let y;
	let x;

	let centreX = -1;
	let centreY = -1;

	// ── AVANT la boucle : récupérer les points clés ───────────────────────
	
	let oeilD = {x: -1, y: -1};
	let oeilG = {x: -1, y: -1};
	let nez = {x: -1, y: -1};
	let faceW  = 0;
	let faceCenter = {x: -1, y: -1};
	let faceRx = 0;
	let faceRy = 0;
	if (faces.length > 0)
	{
		let kp = faces[0].keypoints;
		nez.x  = toDisplayX(kp[1].x);    nez.y  = kp[1].y;
		oeilG.x = toDisplayX(kp[159].x); oeilG.y = kp[159].y;
		oeilD.x = toDisplayX(kp[386].x); oeilD.y = kp[386].y;
		
		let front = {x: toDisplayX(kp[10].x), y: kp[10].y};
		let menton = {x: toDisplayX(kp[152].x), y: kp[152].y};
		let joueG = {x: toDisplayX(kp[234].x), y: kp[234].y};
		let joueD = {x: toDisplayX(kp[454].x), y: kp[454].y};

		faceCenter.x = (front.x + menton.x) * 0.5;
		faceCenter.y = (front.y + menton.y) * 0.5;
		faceRx = dist(joueG.x, joueG.y, joueD.x, joueD.y) * 0.55;
		faceRy = dist(front.x, front.y, menton.x, menton.y) * 0.52;

		faceW = dist(oeilG.x, oeilG.y, oeilD.x, oeilD.y) * 2.5;
	}
	video.loadPixels();
	output = createImage(width, height);
	output.loadPixels();

	// ── DANS la boucle ────────────────────────────────────────────────────
	y = 0;
	while (y < height)
	{
		x = 0;
		while (x < width)
{
    srcX = x;
    srcY = y;

	if (faceCenter.x !== -1) // visage détecté
    {
		let nx = (x - faceCenter.x) / max(faceRx, 1);
		let ny = (y - faceCenter.y) / max(faceRy, 1);
		let inFaceEllipse = (nx * nx + ny * ny) < 1.0;

		if (inFaceEllipse)
        {
            // EFFET 3D LOW-POLY RÉTRO
            let polySize = 16;
           
            // Quantizer la position au grid polygonal
            let polyX = int(x / polySize) * polySize;
            let polyY = int(y / polySize) * polySize;
            
            // Décalage angulaire basé sur la position dans le polygone
            let angleInPoly = atan2(y - (polyY + polySize/2), x - (polyX + polySize/2));
            let offsetMag = 8 * cos(angleInPoly * 2) * sin(angleInPoly);
            
            // Appliquer le décalage
            srcX = int(polyX + polySize/2 + offsetMag);
            srcY = int(polyY + polySize/2 + offsetMag * 0.5);
        }
    }

    // Read sampled color
    let sX = int(constrain(srcX, 0, width  - 1));
    let sY = int(constrain(srcY, 0, height - 1));
	let sampleSX = toVideoSampleX(sX);

	dst  = (y    * width + x)   * 4;
	gSrc = (sY   * width + sampleSX)  * 4;

    output.pixels[dst]     = video.pixels[gSrc];
    output.pixels[dst + 1] = video.pixels[gSrc + 1];
    output.pixels[dst + 2] = video.pixels[gSrc + 2];
    output.pixels[dst + 3] = 255;

    x++;
}
		y++;
	}
	// 1) Mettre la video en miroir
	glitchShift = sin(frameCount * 0.08) * 12;
	if (random() < 0.05)
	{
		glitchShift += random(-25, 25);
	}
   

    output.updatePixels();
    image(output, 0, 0);


	//dessiner un cerclke sur chaque key point
	noStroke();
	fill(0,255, 150, 108);

	if (faces.length === 0)
    return;
 
	face      = faces[0];
	keypoints = face.keypoints.map(pt => ({
		x: toDisplayX(pt.x),
		y: pt.y
	}));

	//definition de zones speciales du visage : les indicies correspondent aux zones anal par m15
	special = {
		33: "oeil G",
		263: "oeil D",
		1: "nez",
		61: "bouche G",
		291: "bouche D",
		234: "joue G",
		454: "Joue D",
		10: "front",
		152: "oeilG",
	};
	fill(255, 50, 50);
	textSize(11);
	// for (let [idx, lables] of Object.entries(special)) {
	// 	let pt = keypoints[idx];
	// 	circle(pt.x, pt.y, 8);
	// 	fill(255);
	// 	// text(lables, pt.x + 6, pt.y + 4);
	// 	fill(255, 80, 80);
	// }
}

