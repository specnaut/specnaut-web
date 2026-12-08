// Every page's shared behaviour: the sky, the bar and the heroes' parallax. Each is enhancement only: without this
// script the page reads the same, on a still gradient under a floating bar.
import { startMotionToggle } from "./motion.js";
import { startNav } from "./nav.js";
import { startParallax } from "./parallax.js";
import { startSky } from "./sky.js";

const canvas = document.querySelector("canvas[data-sky]");
if (canvas) startSky(canvas);
const header = document.querySelector("header[data-nav]");
if (header) startNav(header);
const toggle = document.querySelector("button[data-motion-toggle]");
if (toggle) startMotionToggle(toggle);
startParallax([...document.querySelectorAll("[data-parallax]")]);
