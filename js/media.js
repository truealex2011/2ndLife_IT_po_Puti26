// Материалы, для которых есть живые ролики этапов (site/video/<материал>-<N>.webm). Файл собирает sources/video/build.py
const VIDEOS = new Set(["apple", "banana", "cactus", "coffee", "denim", "grape", "milk", "mushroom", "nets", "orange", "pet", "pineapple", "seaweed", "shoes", "tshirts", "wool"]);
const VIDEO_V = 1795792512;   // версия роликов (против старого кэша)
// Где лежат ролики: "video/" — в папке проекта, иначе внешний адрес (меняется в sources/video/video_base.txt)
const VIDEO_BASE = "https://vtoraya-zhizn-video.vercel.app/video/";
