import numpy as np
from PIL import Image

ramp = [" ", ".", ":", "-", "=" ,"+", "*", "#", "%", "@"]


print("------ ASCII Converter --------")
image_path = r"F:\3. ASCII Art Style\download.jpg"

with Image.open(image_path) as source_image:
    grayscaled_image = source_image.convert("L")
    gray_array = np.array(grayscaled_image)

new_ASCII_image = []

for row in gray_array:
    new_row = []
    for brightness in row:
        if brightness <= 40:
            new_row.append(ramp[0])
        else:
            ramp_index = ((int(brightness) - 41) // 25) + 1
            ramp_index = min(max(ramp_index, 1), len(ramp) - 1)
            new_row.append(ramp[ramp_index])
    new_ASCII_image.append("".join(new_row))


with open("ascii_art.txt", "w") as file:
    file.write("\n".join(new_ASCII_image))

    # We have the ASCII written, now we turn it into a PNG:

