"""MiniMax H3 prompt helpers.

Two helper nodes. Neither touches the H3 model; the only thing that reaches
MiniMax H3 is the text from the Prompt node.

- MiniMax H3 References: wire the same images / videos / audio you wire into
  the H3 node, in the same order. It shows which one is <Picture 1>, <Picture 2>, ...
- MiniMax H3 Prompt: a text box. Type @ for a menu of cues; it knows the
  order from the References node.
"""

from comfy_api.latest import ComfyExtension, io

H3Refs = io.Custom("H3_REFS")


class MiniMaxH3References(io.ComfyNode):
    @classmethod
    def define_schema(cls):
        # Same input names and order as ComfyUI's MiniMax H3 Reference to Video node.
        return io.Schema(
            node_id="MiniMaxH3References",
            display_name="MiniMax H3 References (helper)",
            category="MiniMax H3",
            description="Wire the same images/videos/audio as on the H3 node, in the same order. "
                        "Shows the <Picture N>/<Video N>/<Audio N> numbers and tells the Prompt node about them.",
            inputs=[
                io.Autogrow.Input("ref_images", optional=True, template=io.Autogrow.TemplatePrefix(
                    input=io.Image.Input("ref_image"), prefix="ref_image_", min=0, max=9)),
                io.Autogrow.Input("ref_videos", optional=True, template=io.Autogrow.TemplatePrefix(
                    input=io.Image.Input("ref_video"), prefix="ref_video_", min=0, max=3)),
                io.Autogrow.Input("ref_video_audios", optional=True, template=io.Autogrow.TemplatePrefix(
                    input=io.Audio.Input("ref_video_audio"), prefix="ref_video_audio_", min=0, max=3)),
                io.Autogrow.Input("ref_audios", optional=True, template=io.Autogrow.TemplatePrefix(
                    input=io.Audio.Input("ref_audio"), prefix="ref_audio_", min=0, max=3)),
            ],
            outputs=[H3Refs.Output("references")],
        )

    @classmethod
    def execute(cls, ref_images=None, ref_videos=None, ref_video_audios=None, ref_audios=None) -> io.NodeOutput:
        count = lambda d: sum(1 for v in (d or {}).values() if v is not None)
        return io.NodeOutput({"pictures": count(ref_images), "videos": count(ref_videos),
                              "audios": count(ref_video_audios) + count(ref_audios)})


class MiniMaxH3Prompt(io.ComfyNode):
    @classmethod
    def define_schema(cls):
        return io.Schema(
            node_id="MiniMaxH3Prompt",
            display_name="MiniMax H3 Prompt (@)",
            category="MiniMax H3",
            description="Type @ in the text box for <Picture N>, characters, subjects, speakers and dialogue. "
                        "Connect its output to the prompt of the H3 node.",
            inputs=[
                io.String.Input("prompt", multiline=True, default=""),
                H3Refs.Input("references", optional=True),
            ],
            outputs=[io.String.Output(display_name="prompt")],
        )

    @classmethod
    def execute(cls, prompt, references=None) -> io.NodeOutput:
        # the official closing tag is </d>
        return io.NodeOutput(prompt.replace("<d/>", "</d>"))


class MiniMaxH3PromptHelpers(ComfyExtension):
    async def get_node_list(self):
        return [MiniMaxH3References, MiniMaxH3Prompt]


async def comfy_entrypoint() -> MiniMaxH3PromptHelpers:
    return MiniMaxH3PromptHelpers()


WEB_DIRECTORY = "./web"
