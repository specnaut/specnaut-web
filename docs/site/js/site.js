// Every page's shared behaviour: the sky, the bar and the heroes' parallax. Each is enhancement only: without this
// script the page reads the same, on a still gradient under a floating bar.
import { startNav } from "./nav.js";
import { startParallax } from "./parallax.js";
import { startSky } from "./sky.js";

const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const canvas = document.querySelector("canvas[data-sky]");
if (canvas) startSky(canvas, still);
const header = document.querySelector("header[data-nav]");
if (header) startNav(header);
if (!still) startParallax([...document.querySelectorAll("[data-parallax]")]);
