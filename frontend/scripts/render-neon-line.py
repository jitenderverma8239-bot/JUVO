"""Render an eight-second, fixed-camera UHD neon motion graphic.

Requires Pillow and imageio-ffmpeg. Run with the project Python environment.
"""
import argparse
import bisect
import math
import subprocess
import time
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageOps
import imageio_ffmpeg

W, H = 1920, 1080
LOW = (960, 540)
UHD = (3840, 2160)
FPS = 60
DURATION = 8
DRAW_SECONDS = 5.8
CURVES = [
    [(165, 585), (315, 585), (380, 420), (510, 420)],
    [(510, 420), (640, 420), (720, 610), (850, 610)],
    [(850, 610), (975, 610), (1030, 490), (1010, 365)],
    [(1010, 365), (994, 265), (875, 235), (842, 330)],
    [(842, 330), (805, 435), (928, 547), (1080, 550)],
    [(1080, 550), (1250, 553), (1280, 410), (1425, 410)],
    [(1425, 410), (1540, 410), (1630, 500), (1715, 535)],
]


def smooth(x):
    x = max(0.0, min(1.0, x))
    return x * x * x * (x * (x * 6 - 15) + 10)


def bezier(points, t):
    a = 1 - t
    return tuple(a**3 * points[0][i] + 3*a*a*t * points[1][i]
                 + 3*a*t*t * points[2][i] + t**3 * points[3][i] for i in range(2))


def sample_path():
    points = [bezier(curve, j / 360) for curve in CURVES for j in range(360)]
    points.append(CURVES[-1][-1])
    lengths = [0.0]
    for a, b in zip(points, points[1:]):
        lengths.append(lengths[-1] + math.dist(a, b))
    return points, lengths


def prefix_at(points, lengths, progress):
    distance = progress * lengths[-1]
    i = min(len(points) - 1, max(1, bisect.bisect_right(lengths, distance)))
    span = lengths[i] - lengths[i - 1]
    f = (distance - lengths[i - 1]) / span if span else 0
    a, b = points[i - 1], points[i]
    end = (a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f)
    return points[:i] + [end]


def tint(mask, color):
    return ImageOps.colorize(mask, (0, 0, 0), color)


def screen_at(base, light, x, y, strength=1):
    if strength <= 0:
        return
    left, top = round(x - light.width / 2), round(y - light.height / 2)
    box = (max(0, left), max(0, top), min(base.width, left + light.width),
           min(base.height, top + light.height))
    if box[0] >= box[2] or box[1] >= box[3]:
        return
    tile = light.crop((box[0] - left, box[1] - top, box[2] - left, box[3] - top))
    if strength < 1:
        tile = tile.point([int(v * strength) for v in range(256)] * 3)
    base.paste(ImageChops.screen(base.crop(box), tile), box)


def light_sprite(size, color, core=False):
    center = (size - 1) / 2
    mask = Image.new("L", (size, size))
    values = []
    for y in range(size):
        for x in range(size):
            r = math.hypot(x - center, y - center) / center
            v = .65 * math.exp(-r*r * 8) + .25 * math.exp(-r*r * 38)
            if core:
                v += .8 * math.exp(-r*r * 240)
            values.append(round(255 * min(1, v)) if r < 1 else 0)
    mask.putdata(values)
    return tint(mask, color)


def background():
    radial = ImageOps.invert(Image.radial_gradient("L")).resize(LOW, Image.Resampling.BICUBIC)
    return ImageOps.colorize(radial, (0, 29, 23), (0, 59, 46)).convert("RGB")


def line_mask(points, width, offset=0):
    mask = Image.new("L", LOW)
    coords = [(round(x / 2), round((y + offset) / 2)) for x, y in points]
    if len(coords) > 1:
        ImageDraw.Draw(mask).line(coords, fill=255, width=width, joint="curve")
    return mask


def glass_outline():
    curves = [
        [(120, 18), (72, 18), (46, 50), (46, 91)],
        [(46, 91), (46, 124), (66, 143), (82, 163)],
        [(82, 163), (91, 174), (94, 186), (96, 197)],
        [(96, 197), (111, 202), (129, 202), (144, 197)],
        [(144, 197), (146, 185), (149, 174), (158, 163)],
        [(158, 163), (174, 143), (194, 124), (194, 91)],
        [(194, 91), (194, 50), (168, 18), (120, 18)],
    ]
    return [bezier(c, j / 40) for c in curves for j in range(41)]


def spot_mask(size, center, radius):
    tile = ImageOps.invert(Image.radial_gradient("L")).resize(
        (radius[0] * 2, radius[1] * 2), Image.Resampling.BICUBIC)
    result = Image.new("L", size)
    result.paste(tile, (center[0] - radius[0], center[1] - radius[1]))
    return result


def bulb_sprite(on):
    scale = 3
    size = (240 * scale, 300 * scale)
    xy = lambda p: (round(p[0] * scale), round(p[1] * scale))
    outline = [xy(p) for p in glass_outline()]
    mask = Image.new("L", size)
    ImageDraw.Draw(mask).polygon(outline, fill=255)
    radial = ImageOps.invert(Image.radial_gradient("L")).resize(size, Image.Resampling.BICUBIC)
    glass = ImageOps.colorize(radial, (38, 57, 44) if not on else (124, 75, 22),
                             (102, 129, 92) if not on else (255, 225, 130)).convert("RGBA")
    glass.putalpha(mask.point(lambda v: round(v * (.72 if not on else .97))))
    sheen = spot_mask(size, (76 * scale, 53 * scale), (27 * scale, 50 * scale))
    sheen = ImageChops.multiply(sheen, mask).point(lambda v: round(v * .48))
    glass_rgb = Image.composite(Image.new("RGB", size, (255, 247, 210)), glass.convert("RGB"), sheen)
    if on:
        filament_glow = spot_mask(size, (120 * scale, 110 * scale), (48 * scale, 42 * scale))
        filament_glow = ImageChops.multiply(filament_glow, mask)
        glass_rgb = Image.composite(Image.new("RGB", size, (255, 248, 183)), glass_rgb, filament_glow)
    glass_rgb.putalpha(glass.getchannel("A"))
    glass = glass_rgb
    sprite = Image.new("RGBA", size)
    sprite.alpha_composite(glass)
    draw = ImageDraw.Draw(sprite)
    def stroke(pts, color, width):
        draw.line([xy(p) for p in pts], fill=color, width=round(width * scale), joint="curve")
    def ellipse(box, color):
        draw.ellipse(tuple(round(v * scale) for v in box), fill=color)
    edge = (208, 225, 167, 235) if not on else (255, 224, 143, 255)
    draw.line(outline + [outline[0]], fill=edge, width=3 * scale, joint="curve")
    stroke([(71, 81), (74, 61), (85, 47), (101, 39)], (255, 247, 208, 195), 4)
    stroke([(67, 94), (68, 104)], (255, 247, 208, 150), 2)
    wire = (255, 213, 110, 255) if on else (162, 175, 120, 255)
    stroke([(105, 197), (105, 158), (95, 112), (101, 104)], wire, 2.5)
    stroke([(135, 197), (135, 158), (145, 112), (139, 104)], wire, 2.5)
    coil = [(101 + 38 * j / 100, 104 + 4 * math.sin(j / 100 * math.pi * 10)) for j in range(101)]
    stroke(coil, (255, 242, 172, 255) if on else wire, 2.8)
    draw.rounded_rectangle(tuple(round(v * scale) for v in (94, 193, 146, 238)),
                           radius=7 * scale, fill=(92, 104, 82, 255), outline=(180, 186, 141, 255),
                           width=2 * scale)
    for x in range(98, 143):
        v = 68 + 105 * math.exp(-((x - 108) / 11) ** 2) + 22 * math.exp(-((x - 138) / 4) ** 2)
        stroke([(x, 198), (x, 233)], (round(v), round(v + 7), round(v * .79), 255), 1)
    for y in range(199, 234, 7):
        stroke([(97, y + 3), (143, y - 2)], (200, 202, 158, 255), 2)
        stroke([(98, y + 6), (142, y + 1)], (53, 68, 53, 255), 2)
    ellipse((105, 232, 135, 248), (75, 87, 65, 255))
    return sprite.resize((300, 375), Image.Resampling.LANCZOS)


def render(output, preview):
    points, lengths = sample_path()
    bg = background()
    lime_light = light_sprite(180, (120, 255, 25), True)
    warm_light = light_sprite(340, (255, 177, 55))
    bulb_off, bulb_on = bulb_sprite(False), bulb_sprite(True)
    ffmpeg = imageio_ffmpeg.get_ffmpeg_exe()
    output.parent.mkdir(parents=True, exist_ok=True)
    process = None
    if not preview:
        process = subprocess.Popen([
            ffmpeg, "-hide_banner", "-loglevel", "error", "-y",
            "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", "3840x2160", "-r", str(FPS),
            "-i", "-", "-an", "-c:v", "libx264", "-preset", "ultrafast", "-crf", "16",
            "-threads", "8", "-pix_fmt", "yuv420p", "-movflags", "+faststart", str(output)
        ], stdin=subprocess.PIPE)
    start = time.time()
    try:
        for frame in range(FPS * DURATION if not preview else 1):
            t = frame / FPS if not preview else preview
            progress = smooth(t / DRAW_SECONDS)
            path = prefix_at(points, lengths, progress)
            head = path[-1]
            ignition = smooth((t - 6.05) / .19)
            appear = smooth((t - 5.65) / .34)
            burst = smooth((t - 6.08) / .09) * math.exp(-max(0, t - 6.17) * 7)
            canvas = bg.copy()
            reflection = line_mask(path, 6, 30).filter(ImageFilter.GaussianBlur(15))
            canvas = ImageChops.screen(canvas, tint(reflection, (17, 64, 9)))
            for width, blur, color in [
                (15, 21, (51, 110, 7)), (7, 8, (77, 155, 9)), (3, 2.2, (104, 203, 15))
            ]:
                mask = line_mask(path, width).filter(ImageFilter.GaussianBlur(blur))
                canvas = ImageChops.screen(canvas, tint(mask, color))
            screen_at(canvas, lime_light, head[0] / 2, head[1] / 2, 1 if t < DRAW_SECONDS else max(0, 1 - (t - DRAW_SECONDS) / .28))
            screen_at(canvas, warm_light, 1715 / 2, 445 / 2, ignition * (.7 + .3 * burst))
            if burst > 0:
                rays = Image.new("L", LOW)
                rd = ImageDraw.Draw(rays)
                cx, cy = 1715 / 2, 445 / 2
                for j in range(12):
                    a = j * math.tau / 12
                    r1, r2 = 27 + 15 * (1 - burst), 42 + 32 * (1 - burst)
                    rd.line((cx + math.cos(a)*r1, cy + math.sin(a)*r1,
                             cx + math.cos(a)*r2, cy + math.sin(a)*r2), fill=round(75 * burst), width=1)
                canvas = ImageChops.screen(canvas, tint(rays.filter(ImageFilter.GaussianBlur(1.8)), (255, 190, 75)))
            image = canvas.resize(UHD, Image.Resampling.BICUBIC)
            draw = ImageDraw.Draw(image)
            coords = [(round(x * 2), round(y * 2)) for x, y in path]
            if len(coords) > 1:
                draw.line(coords, fill=(121, 188, 19), width=9, joint="curve")
                draw.line(coords, fill=(200, 255, 36), width=6, joint="curve")
                draw.line(coords, fill=(233, 255, 153), width=2, joint="curve")
                if t < DRAW_SECONDS + .15:
                    distance = progress * lengths[-1]
                    first = max(0, bisect.bisect_left(lengths, max(0, distance - 110)) - 1)
                    trail = path[max(0, first):]
                    if len(trail) > 2:
                        for j in range(1, len(trail)):
                            f = j / (len(trail) - 1)
                            a, b = trail[j - 1], trail[j]
                            draw.line([(round(a[0]*2), round(a[1]*2)), (round(b[0]*2), round(b[1]*2))],
                                      fill=(round(200 + 55*f), 255, round(65 + 150*f)), width=3)
            if t < DRAW_SECONDS + .28:
                alpha = max(0, 1 - max(0, t - DRAW_SECONDS) / .28)
                x, y = head[0] * 2, head[1] * 2
                r = 8 * alpha
                draw.ellipse((x-r, y-r, x+r, y+r), fill=(239, 255, 189))
            if appear > 0:
                sprite = Image.blend(bulb_off, bulb_on, ignition)
                if appear < 1:
                    sprite.putalpha(sprite.getchannel("A").point(lambda v: round(v * appear)))
                image.paste(sprite, (round(1640 * 2), round(378 * 2)), sprite)
            if preview:
                image.resize((1280, 720), Image.Resampling.LANCZOS).save(output)
                print("Preview saved:", output, flush=True)
            else:
                process.stdin.write(image.tobytes())
                if frame % 60 == 0:
                    print(f"Frame {frame}/{FPS * DURATION} · {time.time() - start:.0f}s", flush=True)
    finally:
        if process:
            process.stdin.close()
            if process.wait() != 0:
                raise RuntimeError("FFmpeg encoding failed")
    print("Finished:", output, flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--output", type=Path, default=Path("artifacts/neon-line-4k60.mp4"))
    parser.add_argument("--preview", type=float, default=0)
    args = parser.parse_args()
    render(args.output, args.preview)
