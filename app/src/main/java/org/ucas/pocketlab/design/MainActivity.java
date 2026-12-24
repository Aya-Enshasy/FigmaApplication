package org.ucas.pocketlab.design;

import android.app.*;
import android.os.Bundle;
import android.content.Intent;
import android.net.Uri;
import android.webkit.*;
import android.widget.*;
import android.view.View;
import java.io.*;

public class MainActivity extends Activity {
    private static final String HOST="appassets.androidplatform.net";
    private static final String LOCAL="https://"+HOST+"/assets/figcraft/index.html";
    private static final String ONLINE="https://app.figcraft.org/editor/app/";
    private WebView web;
    private Button options;
    private ValueCallback<Uri[]> picker;
    private byte[] pending;
    private volatile boolean local=true;

    private boolean trusted(){
        if(!local||web==null||web.getUrl()==null)return false;
        return LOCAL.equals(web.getUrl().split("[?#]",2)[0]);
    }
    private void toast(String text){ Toast.makeText(this,text,Toast.LENGTH_LONG).show(); }

    private class Files {
        @JavascriptInterface public void ready(){
            runOnUiThread(()->{if(trusted())options.setVisibility(View.GONE);});
        }
        @JavascriptInterface public void options(){
            runOnUiThread(()->{if(trusted())showOptions();});
        }
        @JavascriptInterface public void save(String name,String data){
            if(data==null||name==null||data.length()>44739240){
                runOnUiThread(()->toast("Maximum export size is 32 MB.")); return;
            }
            try{
                byte[] bytes=android.util.Base64.decode(data,0);
                runOnUiThread(()->{
                    if(!trusted()||pending!=null)return;
                    try{
                        pending=bytes;
                        String mime=MimeTypeMap.getSingleton().getMimeTypeFromExtension(
                            name.substring(name.lastIndexOf('.')+1).toLowerCase(java.util.Locale.ROOT));
                        Intent i=new Intent(Intent.ACTION_CREATE_DOCUMENT)
                            .setType(mime==null?"application/octet-stream":mime)
                            .addCategory(Intent.CATEGORY_OPENABLE)
                            .putExtra(Intent.EXTRA_TITLE,name.replace('/','_').replace('\\','_'));
                        startActivityForResult(i,42);
                    } catch(Exception e){pending=null;toast("Unable to start file export");}
                });
            } catch(IllegalArgumentException e){runOnUiThread(()->toast("Invalid export data"));}
        }
    }
    private void showOptions(){
        new AlertDialog.Builder(this).setTitle("Save your project first. Switching reloads the editor.")
            .setItems(new String[]{"Automatic · recommended","Local · WebGL2","Local · compatibility 4096","Local · GPU auto","Online · automatic GPU","Online · WebGL2","Reload editor"},(d,n)->{
                if(n==6){web.reload();return;}
                local=n<4;
                options.setVisibility(local?View.GONE:View.VISIBLE);
                web.getSettings().setAllowContentAccess(local);
                if(local)web.addJavascriptInterface(new Files(),"PocketFiles");
                else web.removeJavascriptInterface("PocketFiles");
                String[] urls={LOCAL+"?reset=1",LOCAL+"?mode=webgl",LOCAL+"?mode=compact",LOCAL+"?mode=auto",ONLINE,ONLINE+"?webgl"};
                web.loadUrl(urls[n]);
            }).show();
    }
    private static WebResourceResponse empty(){
        return new WebResourceResponse("text/plain","UTF-8",new ByteArrayInputStream(new byte[0]));
    }
    @Override public void onCreate(Bundle b){
        super.onCreate(b);
        LinearLayout root=new LinearLayout(this);root.setOrientation(LinearLayout.VERTICAL);
        options=new Button(this);options.setText("Editor options");options.setOnClickListener(v->showOptions());
        options.setVisibility(View.GONE);root.addView(options);
        web=new WebView(this);web.setBackgroundColor(0xff10192d);root.addView(web,new LinearLayout.LayoutParams(-1,0,1));setContentView(root);
        WebSettings s=web.getSettings();s.setJavaScriptEnabled(true);s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);s.setAllowContentAccess(true);
        web.setWebViewClient(new WebViewClient(){
            @Override public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest r){
                Uri uri=r.getUrl(); String path=uri.getPath();
                if(!"https".equals(uri.getScheme()))return empty();
                if("app.figcraft.org".equals(uri.getHost())&&!local)return null;
                if(!HOST.equals(uri.getHost())||path==null||!path.startsWith("/assets/figcraft/")||path.contains(".."))return empty();
                String type=path.endsWith(".js")?"text/javascript":path.endsWith(".css")?"text/css":
                    path.endsWith(".wasm")?"application/wasm":path.endsWith(".html")?"text/html":"application/octet-stream";
                try{return new WebResourceResponse(type,type.startsWith("text/")?"UTF-8":null,getAssets().open(path.substring(8)));}
                catch(IOException e){return empty();}
            }
            @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){
                Uri uri=r.getUrl();
                return !"https".equals(uri.getScheme())||!(local?HOST:"app.figcraft.org").equals(uri.getHost());
            }
            @Override public void onPageFinished(WebView v,String url){
                if(!trusted())return;
                v.evaluateJavascript("if(document.body.classList.contains('ready'))PocketFiles.ready();",null);
            }
        });
        web.setWebChromeClient(new WebChromeClient(){
            @Override public boolean onShowFileChooser(WebView v,ValueCallback<Uri[]> cb,FileChooserParams p){
                if(picker!=null)picker.onReceiveValue(null);
                picker=cb;
                try{startActivityForResult(p.createIntent(),41);}
                catch(Exception e){picker=null;cb.onReceiveValue(null);}
                return true;
            }
        });
        web.addJavascriptInterface(new Files(),"PocketFiles");
        web.loadUrl(LOCAL);
        web.postDelayed(()->{
            if(web!=null&&local)web.evaluateJavascript("typeof window.studioLoaded==='function'",value->{
                if(local&&!"true".equals(value))options.setVisibility(View.VISIBLE);
            });
        },6500);
    }
    @Override protected void onActivityResult(int req,int result,Intent data){
        super.onActivityResult(req,result,data);
        if(req==41&&picker!=null){
            picker.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(result,data));picker=null;
        }
        if(req==42){
            byte[] bytes=pending;pending=null;
            if(result!=RESULT_OK||data==null)return;
            if(bytes==null){toast("Export interrupted. Export again.");return;}
            new Thread(()->{
                try{
                    try(OutputStream out=getContentResolver().openOutputStream(data.getData(),"wt")){
                        if(out==null)throw new IOException();out.write(bytes);
                    }
                    runOnUiThread(()->toast("File saved"));
                }catch(Exception e){runOnUiThread(()->toast("Save failed. Try another folder."));}
            }).start();
        }
    }
    @Override public void onBackPressed(){
        if(!trusted()){exitDialog();return;}
        web.evaluateJavascript("(()=>{const d=document.querySelector('dialog[open]');if(d){d.close();return true}return false})()",v->{if(!"true".equals(v))exitDialog();});
    }
    private void exitDialog(){
        new AlertDialog.Builder(this).setMessage("Exit editor? Save your work first.").setNegativeButton("Cancel",null).setPositiveButton("Exit",(d,w)->finish()).show();
    }
    @Override protected void onDestroy(){
        if(picker!=null)picker.onReceiveValue(null);
        if(web!=null){web.destroy();web=null;}super.onDestroy();
    }
}
