import unittest
from engines.huashu.speech_lines import burst, mouth, START, PEAK, END

class SpeechLinesTests(unittest.TestCase):
    def test_only_cue_visible(self):
        for frame in (0,START-1,END,179):
            self.assertIsNone(burst(frame).getbbox())
        self.assertIsNotNone(burst(PEAK).getbbox())
    def test_anchor_gap_and_frame_bounds(self):
        for frame in range(START,END):
            x,y,amp,scale=mouth(frame)
            box=burst(frame).getbbox()
            if box is None: continue
            self.assertGreater(box[0],x)
            self.assertLess(box[2],1080)
            self.assertGreater(box[1],0)
            self.assertLess(box[3],1920)
            self.assertGreater(amp,0)
