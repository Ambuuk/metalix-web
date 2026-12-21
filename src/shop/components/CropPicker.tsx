interface Props {
  /** The whole picture and its size in px. */
  image: string;
  w: number;
  h: number;
  /** Width ÷ height of the print it is cropped for. */
  ratio: number;
  /** 0 = the picture's top or left end is kept, 100 = its bottom or right end. */
  value: number;
  onChange: (value: number) => void;
}

/** Which part of a picture is printed when it has to be cropped: the whole picture with the kept part framed. */
export default function CropPicker({ image, w, h, ratio, value, onChange }: Props) {
  const down = w / h < ratio; // the top and bottom are cut off, not the sides
  const kept = (down ? w / ratio / h : (h * ratio) / w) * 100;
  const start = `${((100 - kept) * value) / 100}%`;
  return (
    <div className="crop">
      <span className="crop-picture" aria-hidden="true">
        <img src={image} alt="" draggable="false" />
        <span className="crop-frame" style={down ? { top: start, height: `${kept}%`, width: '100%' } : { left: start, width: `${kept}%`, height: '100%' }}></span>
      </span>
      <label className="crop-control">
        <span className="t">Хэвлэх хэсгээ сонгох</span>
        <input type="range" min={0} max={100} value={value} onChange={(e) => onChange(Number(e.target.value))} />
        <span className="crop-ends" aria-hidden="true"><span>{down ? 'Дээд' : 'Зүүн'}</span><span>{down ? 'Доод' : 'Баруун'}</span></span>
      </label>
    </div>
  );
}
