(function () {
  'use strict';
  const T = window.THREE;
  const D = window.FWM_WORLD_DATA;
  const clamp = (x,a,b) => Math.max(a,Math.min(b,x));
  const rgb = [0x76a5fa,0xb299e6,0x65bca5,0xd6b17a,0xd88eac,0x71bccf,0xc1c77d];
  const samples = D.cameras.flatMap(c=>c.samples);
  const worldPoint = (row) => new T.Vector3(row[3],row[7],row[11]);
  function materialFor(data,options) {
    let color = new T.Color().setRGB(...data.color);
    let roughness=.83, metalness=.0;
    if (data.environment) {
      color=new T.Color(0xe5e9eb);
      if (/floor/.test(data.name)) color=new T.Color(0xe5e8eb);
      if (/wardrobe/.test(data.name)) color=new T.Color(0xb6a58e);
      if (/sofa|chair/.test(data.name)) color=new T.Color(0xbac9d0);
      if (/mirror.*surface|mirror.*panel/.test(data.name)) {color=new T.Color(0xb5c7d5);metalness=.24;roughness=.3;}
      if (/curtain|drape/.test(data.name)) color=new T.Color(0xe9e6df);
      if (/table/.test(data.name)) color=new T.Color(0xd0c0a9);
      if (/frame|rail|mullion/.test(data.name)) color=new T.Color(0xf1f1eb);
      if(options.outdoor){
        color=new T.Color(0xcbd2d7);
        if(/facade|ballroom_corner_building|south_corner_side/.test(data.name))color=new T.Color(0x8193a5);
        if(/paving|ground|dock_slab|quay_step/.test(data.name))color=new T.Color(0x91a1ab);
        if(/water_sheet/.test(data.name)){color=new T.Color(0x426579);roughness=.5;metalness=.15;}
        if(/roof|canopy/.test(data.name))color=new T.Color(0x87969f);
        if(/trunk|branch/.test(data.name))color=new T.Color(0x8d8171);
        if(/foliage|leaves|crown/.test(data.name))color=new T.Color(0x7f9a8b);
        if(/lamp|lantern/.test(data.name))color=new T.Color(0x748993);
      }
      if(options.stairs){
        color=new T.Color(0xc5ccd1);
        if(/floor|step|landing|threshold/.test(data.name))color=new T.Color(0xabb9c1);
        if(/rails|lamp/.test(data.name))color=new T.Color(0x566d7d);
        if(/street_double_doors/.test(data.name))color=new T.Color(0x96806b);
        if(/exterior_ground/.test(data.name))color=new T.Color(0x718792);
      }
    } else if (data.name.includes('rig:entity_0beb0e3c76aee7bc2914')) {
      color=new T.Color(0x3978de);roughness=.55;
    } else if (data.name.includes('rig:entity_2f4183171d0f53984741')) {
      color=new T.Color(0xd49b32);roughness=.55;
    } else if (/entity_abbdf5376a3584d0b7b0|jewelbox/.test(data.name)) {
      color=new T.Color(0x806043);roughness=.57;
    } else {color.lerp(new T.Color(0xdbd5c6),.48);}
    if(!data.environment&&(options.outdoor||options.stairs||options.apartment)){
      color=new T.Color().setRGB(...data.color);roughness=.64;
      if(data.name.includes('entity_2f4183171d0f53984741'))color=new T.Color(0xb98652);
      if(data.name.includes('entity_c57c7f5667e9a07fa3af'))color=new T.Color(0x56a38e);
      if(data.name.includes('entity_0beb0e3c76aee7bc2914'))color=new T.Color(0x3978de);
      if(data.name.includes('entity_8948612ce8dcce149aa6'))color=new T.Color(0xb06f9f);
      if(data.name.includes('entity_8f8207125ecf57985276'))color=new T.Color(0x9d7a54);
      if(options.apartment&&data.name.includes('entity_3a06584d7838e19882a3'))color=new T.Color(0xc67d8e);
      if(options.apartment&&/writing_pen|writing_ink/.test(data.name))color=new T.Color(0x68513a);
      if(/entity_aa19c938bcb6976663f7|cab_door_fittings|cab_draft_horse|cab_shafts/.test(data.name))color=new T.Color(0x8c9baf);
      if(options.stairs){
        if(data.name.includes('entity_a5ba6ad419f9675b3cb6'))color=new T.Color(0xb98652);
        if(data.name.includes('entity_63d5beec55a67fba153c'))color=new T.Color(0x76685c);
        if(data.name.includes('entity_a033200dfa9f38f7e72b'))color=new T.Color(0x9eacc4);
      }
    }
    // Depth bias keeps coplanar facade details legible without moving geometry.
    const facadeBacking=options.outdoor&&data.environment&&/back_mass|recess_back|corner_return|west_return/.test(data.name);
    return new T.MeshStandardMaterial({color,roughness,metalness,side:T.DoubleSide,polygonOffset:facadeBacking,polygonOffsetFactor:1,polygonOffsetUnits:1});
  }

  window.FWM = {
    // Measured cuts in the authentic generated image: frames 117 and 379.
    // Retiming applies only to this explanatory 3D view; source films play at 1x.
    pictureCamera(u) {
      const frame=u*24;
      return frame<117-1e-7?0:frame<379-1e-7?1:2;
    },
    pictureTimeToScene(u) {
      const frame=clamp(u*24,0,449);
      return frame<117?4+frame/117*5:frame<379?9+(frame-117)/262*11:20+(frame-379)/70*3;
    },
    clipCamera(u) {
      const frame=clamp(Math.round(u*24),0,samples.length-1);
      return frame<D.cameras[0].samples.length?0:frame<D.cameras[0].samples.length+D.cameras[1].samples.length?1:2;
    },
    clipTimeToScene(u) {
      const i=clamp(Math.round(u*24),0,samples.length-1);
      return samples[i].scene_time;
    },
    makeWorld(canvas,options={}) {
      const D=options.data||window.FWM_WORLD_DATA;
      const geometries={};
      for(const [key,data] of Object.entries(D.geometry)){
        const geometry=new T.BufferGeometry();
        geometry.setAttribute('position',new T.Float32BufferAttribute(data.positions,3));
        geometry.setIndex(data.indices);geometry.computeVertexNormals();geometries[key]=geometry;
      }
      let width=options.width||1200,height=options.height||700;
      const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,preserveDrawingBuffer:true,powerPreference:'high-performance'});
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));renderer.setSize(width,height,false);
      renderer.setClearColor(0x040608,0);
      renderer.autoClear=false;
      renderer.outputColorSpace=T.SRGBColorSpace;
      renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.15;
      renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
      renderer.localClippingEnabled=!!options.cutaway;
      const scene=new T.Scene();
      scene.add(new T.HemisphereLight(0xe7f0ff,0x7d796b,2.8));
      const key=new T.DirectionalLight(0xfff6e5,2.2);key.position.set(-3,-4,12);key.castShadow=true;
      key.shadow.mapSize.set(2048,2048);key.shadow.camera.left=-8;key.shadow.camera.right=8;key.shadow.camera.top=8;key.shadow.camera.bottom=-8;
      key.shadow.camera.near=.1;key.shadow.camera.far=45;key.shadow.normalBias=.025;key.shadow.bias=-.00018;
      key.shadow.radius=3;scene.add(key);
      if(options.outdoor||options.stairs){
        const center=options.target||[-5,-5,1.4];
        key.position.set(center[0]-12,center[1]-18,38);key.target.position.set(...center);scene.add(key.target);
        Object.assign(key.shadow.camera,{left:-32,right:32,top:32,bottom:-32,far:110});
      }
      const fill=new T.DirectionalLight(0xc3d9fa,1.5);fill.position.set(6,5,7);scene.add(fill);
      const world=new T.Group();scene.add(world);
      const moving=[];const all=[];const timed=[];
      const sourceVisible=(data,time)=>!data.visibleIntervals||data.visibleIntervals.some(([start,end])=>time>=start&&time<end);
      const cutawayMeshes=[];
      const cutPlane=options.cutaway?new T.Plane(new T.Vector3(0,0,-1),options.cutaway.height):null;
      for (const data of D.meshes) {
        // Presentation-only cutaway: foreground fixtures follow the removed wall.
        // The original scene file, recorded proxy and baked actor motion are unchanged.
        if(!options.outdoor&&data.environment && /entrance_frame|entrance_open_leaves|back_fixed_mirror|salon_chandelier|mantel_mirror/.test(data.name))continue;
        const mesh=new T.Mesh(geometries[data.geometry],materialFor(data,options));
        mesh.matrixAutoUpdate=false;mesh.matrix.set(...data.matrix);
        mesh.castShadow=true;mesh.receiveShadow=true;mesh.name=data.name;
        if(options.stairs&&data.environment&&/wall/.test(data.name))mesh.receiveShadow=false;
        world.add(mesh);all.push({mesh,data});if(data.dynamic)moving.push({mesh,data});
        if(data.visibleIntervals)timed.push({mesh,data});
        if(options.cutaway){
          const hidden=options.cutaway.hidden.test(data.name);
          const clipped=data.environment&&options.cutaway.lowWalls.test(data.name);
          if(hidden||clipped)cutawayMeshes.push({mesh,data,hidden,clipped});
        }
      }
      const ground=new T.Mesh(new T.PlaneGeometry(200,200),new T.ShadowMaterial({opacity:.10}));
      ground.position.z=options.outdoor?-2.55:-.195;ground.receiveShadow=true;scene.add(ground);
      const trails=[];
      const trailSpecs=options.trails||[{entity:'entity_0beb0e3c76aee7bc2914',start:9,end:20,color:0x4383d0}];
      for(const spec of trailSpecs){
        const actor=D.meshes.find(m=>m.name.includes(spec.entity+':pelvis__pelvis'));
        if(!actor?.dynamic)continue;
        const points=[];
        for(let f=Math.max(0,Math.round((spec.start-D.start)*D.fps));f<=Math.min(actor.dynamic.length-1,Math.round((spec.end-D.start)*D.fps));f++){
          const row=actor.dynamic[f],z=spec.elevationOffset===undefined?.035:row[11]-spec.elevationOffset;
          points.push(new T.Vector3(row[3],row[7],z));
        }
        const geometry=new T.BufferGeometry().setFromPoints(points);
        const line=new T.Line(geometry,new T.LineBasicMaterial({color:spec.color,transparent:true,opacity:.5}));
        line.renderOrder=15;scene.add(line);trails.push({geometry,line,spec,count:points.length});
      }
      const viewer=new T.PerspectiveCamera(options.fov||34,width/height,.1,250);
      viewer.up.set(0,0,1);
      const target=new T.Vector3(.0,.95,1.36);
      const defaultEye=new T.Vector3(9.8,-13.6,11.6);

      const diagram=new T.Group();scene.add(diagram);
      const cameras=D.cameras.map((data,i)=>{
        const group=new T.Group();diagram.add(group);
        const color=options.cameraColors?.[i]??rgb[i],m=new T.MeshStandardMaterial({color,roughness:.42,metalness:.22});
        const body=new T.Mesh(new T.BoxGeometry(.40,.27,.24),m);body.position.z=.22;group.add(body);
        const lens=new T.Mesh(new T.CylinderGeometry(.115,.13,.18,20),m);lens.rotation.x=Math.PI/2;lens.position.z=.07;group.add(lens);
        const aperture=new T.Mesh(new T.CylinderGeometry(.086,.086,.015,24),new T.MeshStandardMaterial({color:0x112437,metalness:.4,roughness:.25}));
        aperture.rotation.x=Math.PI/2;aperture.position.z=-.023;group.add(aperture);
        const handle=new T.Mesh(new T.BoxGeometry(.23,.05,.15),m);handle.position.set(0,.175,.23);group.add(handle);
        const stand=new T.Group();diagram.add(stand);
        const rodMaterial=new T.MeshStandardMaterial({color:0x526a7e,roughness:.65,metalness:.2});
        const rod=new T.Mesh(new T.CylinderGeometry(.012,.019,1,8),rodMaterial);rod.rotation.x=Math.PI/2;stand.add(rod);
        const feetGeo=new T.BufferGeometry().setFromPoints([new T.Vector3(0,0,.20),new T.Vector3(.23,0,.015),new T.Vector3(0,0,.20),new T.Vector3(-.13,.20,.015),new T.Vector3(0,0,.20),new T.Vector3(-.13,-.20,.015)]);
        stand.add(new T.LineSegments(feetGeo,new T.LineBasicMaterial({color:0x60768a,transparent:true,opacity:.75})));
        const lineGeometry=new T.BufferGeometry();lineGeometry.setAttribute('position',new T.BufferAttribute(new Float32Array(48),3));
        const line=new T.LineSegments(lineGeometry,new T.LineBasicMaterial({color,transparent:true,opacity:.45,depthTest:false}));line.renderOrder=40;diagram.add(line);
        const coneGeometry=new T.BufferGeometry();coneGeometry.setAttribute('position',new T.BufferAttribute(new Float32Array(36),3));
        const cone=new T.Mesh(coneGeometry,new T.MeshBasicMaterial({color,transparent:true,opacity:.045,side:T.DoubleSide,depthWrite:false}));cone.renderOrder=35;diagram.add(cone);
        const optical=new T.PerspectiveCamera(40,16/9,.05,250);optical.up.set(0,0,1);
        const movingCamera=data.samples.some(s=>s.position.some((v,j)=>Math.abs(v-data.samples[0].position[j])>.001));
        if(options.cameraTrails&&movingCamera){
          const pathGeometry=new T.BufferGeometry().setFromPoints(data.samples.map(s=>new T.Vector3(...s.position)));
          const path=new T.Line(pathGeometry,new T.LineDashedMaterial({color:new T.Color(color).multiplyScalar(.58),transparent:true,opacity:.95,dashSize:.18,gapSize:.12}));
          path.computeLineDistances();diagram.add(path);
        }
        return {data,group,line,cone,optical,stand,rod,index:i,movingCamera};
      });
      const a=new T.Vector3(),b=new T.Vector3(),s1=new T.Vector3(),s2=new T.Vector3(),q1=new T.Quaternion(),q2=new T.Quaternion(),m1=new T.Matrix4(),m2=new T.Matrix4();
      let cachedFrame=-1;
      function render(tau,orbit=0,view='overview',cameraOverride=null) {
        tau=clamp(tau,D.start,D.end);
        const sampleFrame=(tau-D.start)*D.fps,lo=Math.floor(sampleFrame),hi=Math.min(Math.round((D.end-D.start)*D.fps),lo+1),alpha=sampleFrame-lo;
        if(sampleFrame!==cachedFrame){
          for(const {mesh,data} of moving){
            if(alpha<.00001)mesh.matrix.set(...data.dynamic[lo]);
            else {
              m1.set(...data.dynamic[lo]);m2.set(...data.dynamic[hi]);
              m1.decompose(a,q1,s1);m2.decompose(b,q2,s2);
              a.lerp(b,alpha);q1.slerp(q2,alpha);s1.lerp(s2,alpha);mesh.matrix.compose(a,q1,s1);
            }
            mesh.matrixWorldNeedsUpdate=true;
          }
          cachedFrame=sampleFrame;
        }
        const found=D.cameras.findIndex(c=>tau<c.interval.end-1e-7);
        const active=Number.isInteger(cameraOverride)?cameraOverride:found<0?D.cameras.length-1:found;
        for(const trail of trails)trail.geometry.setDrawRange(0,clamp(Math.floor((tau-trail.spec.start)*D.fps)+1,0,trail.count));
        for(const c of cameras){
          const data=c.data;
          // The last recorded sample includes the shot endpoint. Use actual
          // timestamps instead of stretching sample indices across the window.
          let left=0,right=data.samples.length-1;
          while(left+1<right){const mid=(left+right)>>1;if(data.samples[mid].scene_time<=tau)left=mid;else right=mid;}
          const from=data.samples[left],to=data.samples[right];
          const amount=clamp((tau-from.scene_time)/Math.max(1e-9,to.scene_time-from.scene_time),0,1);
          const state={lens_mm:from.lens_mm+(to.lens_mm-from.lens_mm)*amount};
          const position=new T.Vector3(...from.position).lerp(new T.Vector3(...to.position),amount);
          const aim=new T.Vector3(...from.target).lerp(new T.Vector3(...to.target),amount);
          c.optical.position.copy(position);c.optical.fov=2*Math.atan(data.sensorWidth/(2*state.lens_mm*(16/9)))*180/Math.PI;
          c.optical.lookAt(aim);c.optical.updateProjectionMatrix();c.optical.updateMatrixWorld(true);
          c.group.position.copy(position);c.group.quaternion.copy(c.optical.quaternion);c.group.scale.setScalar(options.cameraScale||1);
          const base=options.cameraBaseHeight||0,rodHeight=Math.max(.1,position.z-base-.12);
          c.stand.position.set(position.x,position.y,base);c.rod.scale.y=rodHeight;c.rod.position.z=rodHeight/2;
          c.stand.visible=!(options.cameraTrails&&c.movingCamera);
          const depth=Math.min(position.distanceTo(aim)*.9,options.outdoor?7:4.5),halfW=depth*data.sensorWidth/(2*state.lens_mm),halfH=halfW/(16/9);
          const corners=[[-halfW,-halfH,-depth],[halfW,-halfH,-depth],[halfW,halfH,-depth],[-halfW,halfH,-depth]].map(p=>new T.Vector3(...p).applyMatrix4(c.optical.matrixWorld));
          c.corners=corners;
          const lines=[];for(let k=0;k<4;k++){lines.push(...position.toArray(),...corners[k].toArray(),...corners[k].toArray(),...corners[(k+1)%4].toArray());}
          c.line.geometry.attributes.position.array.set(lines);c.line.geometry.attributes.position.needsUpdate=true;c.line.geometry.computeBoundingSphere();
          const cone=[];for(let k=0;k<4;k++)cone.push(...position.toArray(),...corners[k].toArray(),...corners[(k+1)%4].toArray());
          c.cone.geometry.attributes.position.array.set(cone);c.cone.geometry.attributes.position.needsUpdate=true;c.cone.geometry.computeBoundingSphere();
          c.line.material.opacity=c.index===active?.63:.16;c.cone.material.opacity=c.index===active?.067:.015;
        }
        const eye=defaultEye.clone();const angle=orbit*.06;
        eye.applyAxisAngle(new T.Vector3(0,0,1),angle);
        if(options.eye)eye.fromArray(options.eye);
        viewer.position.copy(eye);viewer.lookAt(options.target?new T.Vector3(...options.target):target);viewer.updateMatrixWorld(true);
        diagram.visible=view==='overview'&&options.showCameras!==false;
        for(const trail of trails)trail.line.visible=view==='overview';
        for(const {mesh,data} of timed)mesh.visible=sourceVisible(data,tau);
        for(const entry of cutawayMeshes){
          entry.mesh.visible=sourceVisible(entry.data,tau)&&!(view==='overview'&&entry.hidden);
          entry.mesh.material.clippingPlanes=view==='overview'&&entry.clipped?[cutPlane]:null;
          entry.mesh.material.clipShadows=true;
        }
        renderer.setViewport(0,0,width,height);
        renderer.setScissorTest(false);
        renderer.clear();
        if(view!=='overview'){
          const cameraWidth=Math.min(width,height*16/9),cameraHeight=cameraWidth*9/16;
          renderer.setViewport((width-cameraWidth)/2,(height-cameraHeight)/2,cameraWidth,cameraHeight);
        }
        renderer.render(scene,view==='overview'?viewer:cameras[Number(view)].optical);
        renderer.setViewport(0,0,width,height);
        const projected=cameras.map(c=>{
          const p=c.optical.position.clone().project(viewer);return {x:(p.x+1)*width/2,y:(1-p.y)*height/2,z:p.z,active:c.index===active,frustum:c.corners.map(v=>{const q=v.clone().project(viewer);return {x:(q.x+1)*width/2,y:(1-q.y)*height/2};})};
        });
        return {tau,active,projected};
      }
      render(options.initialTime??D.start);
      return {render,renderer,scene,viewer,cameras,
        resize(w,h) { width=w; height=h; renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1,2)); renderer.setSize(w,h,false); viewer.aspect=w/h; viewer.updateProjectionMatrix(); },
        dispose(){
          const disposed=new Set();
          scene.traverse(object=>{
            for(const resource of [object.geometry,...(Array.isArray(object.material)?object.material:[object.material])]){
              if(resource&&!disposed.has(resource)){resource.dispose();disposed.add(resource);}
            }
            object.shadow?.dispose();
          });
          for(const geometry of Object.values(geometries))if(!disposed.has(geometry))geometry.dispose();
          renderer.dispose();
        }
      };
    }
  };
})();
