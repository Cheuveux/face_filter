let faceMesh;
let video;
let faces = [];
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

function draw()
{
	let face;
	let keypoints;
	let special;

	// 1) Mettre la video en miroir
	push();
		translate(width, 0);
		scale (-1, 1);
		image(video, 0, 0, width, height);
	pop();
	
	if (faces.length === 0)
		return ;
	face = faces[0];
	keypoints = face.keypoints.map(pt => ({
		x: width - pt.x,
		y: pt.y
	}));

	//dessiner un cerclke sur chaque key point
	noStroke();
	fill(0,255, 150, 108);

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
		152: "menton",
	};
	fill(255, 50, 50);
	textSize(11);
	for (let [idx, lables] of Object.entries(special)) {
		let pt = keypoints[idx];
		circle(pt.x, pt.y, 8);
		fill(255);
		// text(lables, pt.x + 6, pt.y + 4);
		fill(255, 80, 80);
	}
}

