// The small part of WebGL the kit needs: programs, buffers and textures.

// Which call sets a uniform, by the name of its type.
const SETTERS = {
  FLOAT: 'uniform1f',
  SAMPLER_2D: 'uniform1i',
  FLOAT_VEC2: 'uniform2fv',
  FLOAT_VEC3: 'uniform3fv',
  FLOAT_VEC4: 'uniform4fv'
};

// Compiles one shader. Throws with the message of the driver.
function compile(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    throw new Error(gl.getShaderInfoLog(shader) || 'shader');
  }
  return shader;
}

/** Two shaders and their inputs. */
export class Program {
  /**
   * @param {WebGLRenderingContext} gl
   * @param {string} vertexSource
   * @param {string} fragmentSource
   */
  constructor(gl, vertexSource, fragmentSource) {
    this.gl = gl;
    this.program = gl.createProgram();
    gl.attachShader(this.program, compile(gl, gl.VERTEX_SHADER, vertexSource));
    gl.attachShader(this.program, compile(gl, gl.FRAGMENT_SHADER, fragmentSource));
    gl.linkProgram(this.program);
    if (!gl.getProgramParameter(this.program, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(this.program) || 'link');
    }
    this.findUniforms();
    this.findAttributes();
  }

  // Makes a function for every uniform that sets it.
  findUniforms() {
    const { gl, program } = this;
    this.setters = {};
    for (let i = 0; i < gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS); i++) {
      const { name, type } = gl.getActiveUniform(program, i);
      const location = gl.getUniformLocation(program, name);
      const setter = Object.keys(SETTERS).find(key => gl[key] === type);
      this.setters[name] = setter
        ? value => gl[SETTERS[setter]](location, value)
        : value => gl.uniformMatrix3fv(location, false, value);
    }
  }

  // Looks up the places of the attributes.
  findAttributes() {
    const { gl, program } = this;
    this.attributes = {};
    for (let i = 0; i < gl.getProgramParameter(program, gl.ACTIVE_ATTRIBUTES); i++) {
      const { name } = gl.getActiveAttrib(program, i);
      this.attributes[name] = gl.getAttribLocation(program, name);
    }
  }

  /**
   * Makes this the program in use and sets some of its uniforms.
   * @param {Object<string, (number|number[])>} uniforms
   */
  use(uniforms) {
    this.gl.useProgram(this.program);
    this.set(uniforms);
  }

  /**
   * Sets uniforms. Those the shaders do not use are left out.
   * @param {Object<string, (number|number[])>} uniforms
   */
  set(uniforms) {
    for (const name of Object.keys(uniforms)) {
      if (this.setters[name]) this.setters[name](uniforms[name]);
    }
  }

  /**
   * Draws triangles.
   * @param {object} mesh
   * @param {WebGLBuffer} mesh.points
   * @param {WebGLBuffer} [mesh.ids] which points make the triangles. Without it they follow each other.
   * @param {number} mesh.count
   * @param {number} mesh.stride floats for each point
   * @param {Array[]} mesh.fields the attributes as [name, floats, first float]
   * @param {number} [mode] TRIANGLES when left out
   */
  draw({ points, ids, count, stride, fields }, mode = this.gl.TRIANGLES) {
    const { gl, attributes } = this;
    const own = fields.filter(([name]) => attributes[name] !== undefined);
    gl.bindBuffer(gl.ARRAY_BUFFER, points);
    for (const [name, size, first] of own) {
      gl.enableVertexAttribArray(attributes[name]);
      gl.vertexAttribPointer(attributes[name], size, gl.FLOAT, false, stride * 4, first * 4);
    }
    if (ids) {
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ids);
      gl.drawElements(mode, count, gl.UNSIGNED_SHORT, 0);
    } else gl.drawArrays(mode, 0, count);
    for (const [name] of own) gl.disableVertexAttribArray(attributes[name]);
  }
}

// Puts data into a new buffer on the graphics card.
function createBuffer(gl, target, data) {
  const buffer = gl.createBuffer();
  gl.bindBuffer(target, buffer);
  gl.bufferData(target, data, gl.STATIC_DRAW);
  return buffer;
}

/**
 * Puts a mesh on the graphics card, for Program.draw().
 * @param {WebGLRenderingContext} gl
 * @param {Array[]} fields the attributes in their order, as [name, floats]
 * @param {number[]} points all floats of all points
 * @param {number[]} [ids] three points for each triangle
 * @returns {{points: WebGLBuffer, ids: (WebGLBuffer|null), count: number, stride: number, fields: Array[]}}
 */
export function createMesh(gl, fields, points, ids) {
  let stride = 0;
  const placed = fields.map(([name, size]) => {
    stride += size;
    return [name, size, stride - size];
  });
  return {
    points: createBuffer(gl, gl.ARRAY_BUFFER, new Float32Array(points)),
    ids: ids ? createBuffer(gl, gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ids)) : null,
    count: ids ? ids.length : points.length / stride,
    stride,
    fields: placed
  };
}

/**
 * Makes a texture from a canvas, with smaller copies for dice that are far away. It stays bound.
 * @param {WebGLRenderingContext} gl
 * @param {HTMLCanvasElement} canvas
 * @returns {WebGLTexture}
 */
export function createTexture(gl, canvas) {
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  return texture;
}
