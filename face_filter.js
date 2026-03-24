let faceMesh;
let video;
let faces = [];
let glitchShift = 0;
const canva_width = 640;
const canva_height = 480;

// SET-UP

function setup()
{
	createCanvas(canva_width, canva_height);
	video = createCapture({video: {facingMode: "user"}, audio: false});
	video.size(canva_width, canva_height);
	video.hide();
	
	//chargement du modele faceMesh de ml5
	faceMesh = ml5.faceMesh(video, modelReady);
	pixelDensity(1);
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

// ── AVANT la boucle : récupérer les points clés ───────────────────────
let nez    = { x: -1, y: -1 };
let joueG  = { x: -1, y: -1 };
let joueD  = { x: -1, y: -1 };
let faceW  = 0;

	if (faces.length > 0)
	{
		let kp = faces[0].keypoints;

		nez.x   = width - kp[1].x;   nez.y   = kp[1].y;
		joueG.x = width - kp[234].x; joueG.y = kp[234].y;
		joueD.x = width - kp[454].x; joueD.y = kp[454].y;

		// largeur du visage = distance joue gauche → joue droite
		faceW = dist(joueG.x, joueG.y, joueD.x, joueD.y);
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
			srcX = width - 1 - x; // miroir
			srcY = y;

			let offsetX = 0;
			let offsetY = 0;

			if (nez.x !== -1) // visage détecté
			{
				// Warp nez : gonfle avec rayon = 18% de la largeur visage
				let w = radialWarp(x, y, nez.x, nez.y, faceW * 0.18, -30);
				offsetX += w.x;
				offsetY += w.y;

				// Warp joue gauche : gonfle
				w = radialWarp(x, y, joueG.x, joueG.y, faceW * 0.35, -40);
				offsetX += w.x;
				offsetY += w.y;

				// Warp joue droite : gonfle
				w = radialWarp(x, y, joueD.x, joueD.y, faceW * 0.35, -40);
				offsetX += w.x;
				offsetY += w.y;
			}

			// Lire le pixel source avec le décalage appliqué
			let sX = int(constrain(srcX + offsetX, 0, width  - 1));
			let sY = int(constrain(srcY + offsetY, 0, height - 1));

			dst  = (y    * width + x)   * 4;
			gSrc = (sY   * width + sX)  * 4; // ← on lit ICI avec le warp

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
		x: width - pt.x,
		y: pt.y
	}));

	//definition de zones speciales du visage : les indicies correspondent aux zones anal par m16
	special = {
		33: "oeil G",
		263: "oeil D",
		1: "nez",
		61: "bouche G",
		291: "bouche D",
		234: "joue G",
		454: "Joue D",
		10: "front",
		152: "menton",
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

