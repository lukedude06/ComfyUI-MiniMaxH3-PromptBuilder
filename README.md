# MiniMax H3 prompt helpers for ComfyUI

A prompt box that helps you write prompts in the official MiniMax H3 format.

## Install

Copy this folder into `ComfyUI/custom_nodes/` and restart ComfyUI.
Add the nodes from the **MiniMax H3** category:

- **MiniMax H3 Prompt (@)**: the prompt box. Connect its text to the H3 node's `prompt`.
- **MiniMax H3 References**: shows which picture is `<Picture 1>`, `<Picture 2>` and so on.

## How to use it

**Type `@`** to open the menu: sections, characters, shots, camera moves, styles and more.

![The @ menu](docs/at-menu.png)

**Press Tab** anywhere: the same cue menu opens every time. What fits here is on top, like the next shot.

![Tab at the end of a shot](docs/tab-next.png)

**Type a few letters, then Tab** (or keep typing in the menu) to narrow it down.

![Tab after "the camera pa"](docs/tab-list.png)

**Click a word** to swap it for another one.

![Clicking a camera move](docs/click.png)

## Keys

| Key | Does |
|---|---|
| `@` | opens the menu |
| Tab | opens the cue menu (in a menu: takes the highlighted cue) |
| Shift+Tab | goes to the next `…` |
| Ctrl+. | fixes the problem under the caret |
| Esc | closes the menu |

For more detail, see [GUIDE.md](GUIDE.md).
